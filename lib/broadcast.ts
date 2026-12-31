import "server-only";
import { randomInt } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, rename, rm, writeFile } from "node:fs/promises";
import { run } from "./db";
import { endGoal } from "./goals";
import { newId, videoId } from "./ids";
import { autoStarts, type Camera, cameraChunk, chosenFor, closeBroadcast, connectCamera, connected, connectEncoder, dropEncoders, EncoderFeed, encoderFor, goLive, type Hooks, liveDir } from "./ingest";
import { clearViewers, closeStreams, publish, viewerCount } from "./live";
import { lastSegment, liveReady, liveSeconds } from "./livehls";
import { startSampling } from "./liveroom";
import { endPoll } from "./livestream";
import { UPLOADS, videoDir } from "./media";
import { membersToTell } from "./memberships";
import { notify } from "./notifications";
import path from "./path";
import { endQna } from "./qna";
import { redirectTarget } from "./redirects";
import { startRtmp, stopRtmp } from "./rtmp";
import { NEW_STREAM, type StreamKey, type StreamSettings, streamSettings, type StreamVisibility } from "./streamTypes";
import { enqueue, ffmpeg, grabFrame, writeThumbnail } from "./transcode";
import { indexVideo } from "./videos";

const RECONNECT_MS = 60_000;
const LETTERS = "abcdefghjkmnpqrstuvwxyz0123456789";
const newKey = () => Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("")).join("-");

const g = globalThis as typeof globalThis & { __ytClosing?: { busy: Set<string>; timers: Map<string, ReturnType<typeof setTimeout>>; stopped: boolean } };
const closing = (g.__ytClosing ??= { busy: new Set(), timers: new Map(), stopped: false });

export async function streamKeys(channelId: string): Promise<StreamKey[]> {
  const { rows } = await run("select id, name, key from stream_keys where channel_id = ? order by created_at", [channelId]);
  return rows.map((r) => ({ id: r.id as string, name: r.name as string, key: r.key as string }));
}

export async function addStreamKey(channelId: string, name: string): Promise<StreamKey> {
  const added = { id: newId(), name, key: newKey() };
  await run("insert into stream_keys (id, channel_id, name, key, created_at) values (?, ?, ?, ?, ?)", [added.id, channelId, name, added.key, Date.now()]);
  return added;
}

export const defaultKey = async (channelId: string) => (await streamKeys(channelId))[0] ?? (await addStreamKey(channelId, "Default stream key"));

export async function resetStreamKey(channelId: string, id: string) {
  const { rows } = await run("update stream_keys set key = ? where id = ? and channel_id = ? returning key", [newKey(), id, channelId]);
  encoderFor(id)?.drop();
  return (rows[0]?.key as string | undefined) ?? null;
}

async function load(id: string) {
  const { rows } = await run("select channel_id, live, visibility, thumb, stream from videos where id = ?", [id]);
  const r = rows[0];
  const settings = streamSettings(r?.stream);
  return r && settings ? { channelId: r.channel_id as string, live: r.live as "live" | "upcoming" | "ended", thumb: r.thumb as string, settings } : null;
}

const hooks: Hooks = {
  started: (id) => void whenReady(id).catch((e) => console.error(`live ${id}:`, (e as Error).message)),
  lost: (id) => void signalLost(id).catch((e) => console.error(`live ${id}:`, (e as Error).message)),
};

async function whenReady(id: string) {
  for (let i = 0; i < 160 && connected(id) && !(await liveReady(id)); i++) await new Promise((resolve) => setTimeout(resolve, 250));
  if (!connected(id) || !(await liveReady(id))) return;
  publish(`broadcast:${id}`, "preview", {});
  const video = await load(id);
  if (video?.live === "upcoming" && video.settings.autoStart && autoStarts(id)) await startBroadcast(id, true);
}

async function signalLost(id: string) {
  const video = await load(id);
  if (!video || connected(id)) return;
  if (video.live === "upcoming") await closePreview(id);
  else if (video.live === "live" && video.settings.autoStop) stopSoon(id);
}

export async function closePreview(id: string) {
  const n = await closeBroadcast(id);
  if (n) for (const file of [String(n), `rec-${n}.flv`, `rec-${n}.webm`, `rec-${n}.mp4`]) await rm(path.join(liveDir(id), file), { recursive: true, force: true });
}

export async function discardBroadcast(id: string) {
  await closeBroadcast(id);
  clearViewers(id);
  publish(`live:${id}`, "ended", {});
}

function stopSoon(id: string) {
  clearTimeout(closing.timers.get(id));
  if (closing.stopped) return;
  closing.timers.set(
    id,
    setTimeout(() => {
      closing.timers.delete(id);
      if (!connected(id)) finishBroadcast(id).catch((e) => console.error(`live ${id}:`, (e as Error).message));
    }, RECONNECT_MS),
  );
}

export function bindEncoder(id: string, settings: StreamSettings, live = false) {
  if (settings.source === "encoder" && settings.key) connectEncoder(settings.key, id, { latency: settings.latency, live, recording: live || settings.autoStart, hooks });
}

async function accept(key: string, disconnect: () => void) {
  const { rows } = await run("select id, channel_id from stream_keys where key = ?", [key]);
  if (!rows[0]) return null;
  const feed = new EncoderFeed(rows[0].id as string, disconnect);
  const bound = await run(
    `select id, live, stream from videos where channel_id = ? and live in ('live', 'upcoming') and json_extract(stream, '$.source') = 'encoder' and json_extract(stream, '$.key') = ?
     order by live = 'live' desc, id = ? desc, live_scheduled_at is null desc, live_scheduled_at, created_at desc limit 1`,
    [rows[0].channel_id, feed.key, chosenFor(feed.key)],
  );
  const video = bound.rows[0];
  if (video) bindEncoder(video.id as string, streamSettings(video.stream)!, video.live === "live");
  return feed;
}

export async function receiveCamera(id: string, session: string, n: number, data: Buffer, camera: Camera) {
  if (n) return cameraChunk(id, session, n, data);
  const video = await load(id);
  if (!video || video.live === "ended" || video.settings.source !== "webcam") return false;
  await connectCamera(id, { latency: video.settings.latency, live: video.live === "live", recording: true, hooks }, session, camera);
  return cameraChunk(id, session, n, data);
}

function stopIngest() {
  closing.stopped = true;
  closing.timers.forEach((timer) => clearTimeout(timer));
  stopRtmp();
  dropEncoders();
  closeStreams();
}

export async function startIngest() {
  startRtmp(accept);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stopIngest);
  startSampling();
  const { rows } = await run("select id, stream from videos where live = 'live' and stream is not null");
  for (const r of rows) if (streamSettings(r.stream)!.autoStop) stopSoon(r.id as string);
}

async function placeholderThumbnail(channelId: string) {
  const sharp = (await import("sharp")).default;
  const { rows } = await run("select m.path from channels c join media m on m.id = coalesce(c.banner_id, c.avatar_id) where c.id = ?", [channelId]);
  const art = rows[0]?.path ? path.join(UPLOADS, rows[0].path as string) : null;
  const base = art ? sharp(art).resize(1280, 720, { fit: "cover" }).blur(16).modulate({ brightness: 0.5 }) : sharp({ create: { width: 1280, height: 720, channels: 3, background: "#202020" } });
  return base.jpeg({ quality: 85 }).toBuffer();
}

export type BroadcastInput = { title: string; description: string; category: string; visibility: StreamVisibility; at: number | null; settings: Partial<StreamSettings> };

export async function createBroadcast(channelId: string, input: BroadcastInput) {
  const id = videoId();
  const now = Date.now();
  const settings: StreamSettings = { ...NEW_STREAM, ...input.settings, from: null, aired: undefined };
  const listed = input.visibility === "public" || input.visibility === "members";
  if (settings.source === "encoder") settings.key ??= (await defaultKey(channelId)).id;
  await run(
    `insert into videos (id, channel_id, title, description, category, visibility, status, live, live_scheduled_at, published_at, stream, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, ?, ?, ?, ?)`,
    [id, channelId, input.title, input.description, input.category, input.visibility, input.at ? "ready" : "waiting", input.at, input.at && listed ? now : null, JSON.stringify(settings), now, now],
  );
  await writeThumbnail(await placeholderThumbnail(channelId), videoDir(id), "auto1", false).catch(() => {});
  await indexVideo(id);
  if (!input.at) bindEncoder(id, settings);
  return id;
}

export async function saveStream(id: string, patch: Partial<StreamSettings>) {
  const video = await load(id);
  if (!video) return null;
  const settings = { ...video.settings, ...patch };
  await run("update videos set stream = ?, updated_at = ? where id = ?", [JSON.stringify(settings), Date.now(), id]);
  return settings;
}

async function liveThumbnail(id: string) {
  const segment = await lastSegment(id);
  if (!segment) return;
  await writeThumbnail(await grabFrame(segment.file, 0), videoDir(id), "auto1", segment.vertical);
  await run("update videos set updated_at = ? where id = ?", [Date.now(), id]);
}

export async function startBroadcast(id: string, auto = false) {
  const video = await load(id);
  if (video?.live !== "upcoming") return false;
  const now = Date.now();
  const settings = { ...video.settings, from: goLive(id, auto) };
  const { rows } = await run(
    `update videos set live = 'live', status = 'ready', live_started_at = ?, peak_viewers = ?, published_at = case when visibility in ('public', 'members') then ? else published_at end, stream = ?, updated_at = ?
     where id = ? and live = 'upcoming' returning visibility, member_levels`,
    [now, viewerCount(id), now, JSON.stringify(settings), now, id],
  );
  if (!rows.length) return false;
  if (video.thumb !== "custom") await liveThumbnail(id).catch((e) => console.error(`live thumbnail ${id}:`, (e as Error).message));
  publish(`live:${id}`, "started", { at: now });
  const members = rows[0].visibility === "members";
  if (!members && rows[0].visibility !== "public") return true;
  const told = members
    ? await membersToTell(video.channelId, rows[0].member_levels)
    : (await run("select user_id from subscriptions where channel_id = ? and notify != 'none' union select user_id from premiere_reminders where video_id = ?", [video.channelId, id])).rows.map((r) => r.user_id as string);
  for (const userId of told) await notify({ userId, type: "live", actorChannelId: video.channelId, videoId: id, members });
  return true;
}

async function gatherRecording(id: string) {
  const dir = liveDir(id);
  const source = path.join(videoDir(id), "source");
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^rec-\d+\./.test(f)).sort((a, b) => parseInt(a.slice(4)) - parseInt(b.slice(4)));
  if (files.length > 1) {
    const list = path.join(dir, "parts.txt");
    await writeFile(list, files.map((f) => `file '${f}'`).join("\n"));
    const format = files[0].endsWith(".flv") ? ["-muxdelay", "0", "-muxpreload", "0", "-f", "mpegts"] : ["-f", "matroska"];
    await ffmpeg(["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", ...format, source], 0, () => {});
    await Promise.all(files.map((f) => rm(path.join(dir, f), { force: true })));
  } else if (files.length) await rename(path.join(dir, files[0]), source);
  return files.length > 0 || existsSync(source);
}

export async function archive(id: string) {
  if (!(await gatherRecording(id).catch(() => false))) return false;
  enqueue(id, async () => publish(`live:${id}`, "replay", { id }));
  return true;
}

export async function finishBroadcast(id: string) {
  if (closing.busy.has(id)) return;
  closing.busy.add(id);
  try {
    const video = await load(id);
    if (video?.live !== "live") return;
    const watching = viewerCount(id);
    await closeBroadcast(id);
    const now = Date.now();
    await run(
      `update videos set live = 'ended', live_ended_at = ?, status = 'processing', progress = 0, duration = ?, stream = json_set(stream, '$.aired', visibility), visibility = case when ? and visibility = 'public' then 'unlisted' else visibility end,
         peak_viewers = max(peak_viewers, ?), updated_at = ? where id = ? and live = 'live'`,
      [now, await liveSeconds(id, video.settings.from), video.settings.unlist ? 1 : 0, watching, now, id],
    );
    clearViewers(id);
    const [redirect] = await Promise.all([redirectTarget(video.settings.redirect), endQna(id), endPoll(id), endGoal(id)]);
    publish(`live:${id}`, "ended", { redirect });
    if (!(await archive(id))) await run("update videos set status = 'failed', error = 'This live stream recording is not available.', updated_at = ? where id = ?", [Date.now(), id]);
  } finally {
    closing.busy.delete(id);
  }
}

export async function sweepLiveFolders() {
  const now = Date.now();
  const { rows } = await run("select id from videos where live = 'ended' and status = 'ready' and stream is not null and live_ended_at between ? and ?", [now - 7 * 86_400_000, now - 86_400_000]);
  for (const r of rows) await rm(liveDir(r.id as string), { recursive: true, force: true });
}
