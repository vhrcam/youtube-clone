import "server-only";
import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { promisify } from "node:util";
import { run } from "./db";
import { startEdit } from "./editor";
import { newId } from "./ids";
import { mediaFile, saveImage, videoDir } from "./media";
import { notify, notifySubscribers } from "./notifications";
import path from "./path";
import { createPlaylist, updatePlaylist, type Visibility } from "./playlists";
import { finishVideo, processVideo, runJob } from "./transcode";
import { createVideo, indexVideo } from "./videos";

const exec = promisify(execFile);
const UA = { "User-Agent": "youtube-clone-podcasts/1.0 (local development)" };
const HOUR = 3_600_000;
const FIRST = 10;

type Episode = { guid: string; title: string; description: string; published: number; audio: string };
type Feed = { title: string; description: string; image: string | null; episodes: Episode[] };

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
const plain = (html: string) =>
  decode(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "";
const attr = (xml: string, name: string, key: string) => xml.match(new RegExp(`<${name}\\s[^>]*?${key}="([^"]+)"`, "i"))?.[1] ?? null;

export function parseFeed(xml: string): Feed {
  const head = xml.split(/<item[\s>]/i)[0];
  return {
    title: plain(tag(head, "title")).slice(0, 150),
    description: plain(tag(head, "description") || tag(head, "itunes:summary")).slice(0, 5000),
    image: decode(attr(head, "itunes:image", "href") ?? tag(tag(head, "image"), "url")) || null,
    episodes: (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []).flatMap((item) => {
      const audio = attr(item, "enclosure", "url");
      if (!audio) return [];
      return [
        {
          guid: decode(tag(item, "guid")) || decode(audio),
          title: plain(tag(item, "title")).slice(0, 100) || "Episode",
          description: plain(tag(item, "description") || tag(item, "itunes:summary") || tag(item, "content:encoded")).slice(0, 5000),
          published: Date.parse(decode(tag(item, "pubDate"))) || Date.now(),
          audio: decode(audio),
        },
      ];
    }),
  };
}

async function fetchFeed(url: string) {
  const res = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`The feed returned HTTP ${res.status}`);
  return parseFeed(await res.text());
}

async function download(url: string, file: string) {
  const res = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(HOUR / 2) });
  if (!res.ok || !res.body) throw new Error(`Download failed with HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as WebStream), createWriteStream(file));
}

async function still(art: Buffer | null) {
  const sharp = (await import("sharp")).default;
  if (!art) return sharp({ create: { width: 1280, height: 720, channels: 3, background: "#202020" } }).jpeg().toBuffer();
  const back = await sharp(art).resize(1280, 720, { fit: "cover" }).blur(30).modulate({ brightness: 0.45 }).toBuffer();
  const cover = await sharp(art).resize(560, 560, { fit: "cover" }).toBuffer();
  return sharp(back).composite([{ input: cover, gravity: "center" }]).jpeg({ quality: 90 }).toBuffer();
}

const textOf = (e: Episode) => `${e.title}\n${e.description}`;

async function importEpisode(feedId: string, e: Episode) {
  const { rows } = await run("select channel_id, playlist_id, paid from podcast_feeds where id = ?", [feedId]);
  if (!rows[0]) return;
  const id = await createVideo(rows[0].channel_id as string, `${e.title}.mp3`);
  await run("insert or ignore into podcast_episodes (feed_id, guid, video_id, text) values (?, ?, ?, ?)", [feedId, e.guid, id, textOf(e)]);
  await run("update videos set title = ?, description = ?, paid_promotion = ?, visibility = 'private', status = 'processing', updated_at = ? where id = ?", [e.title, e.description, rows[0].paid, Date.now(), id]);
  await run("insert or ignore into playlist_items (playlist_id, video_id, position, added_at) values (?, ?, ?, ?)", [rows[0].playlist_id, id, -Math.floor(e.published / 1000), Date.now()]);
  renderEpisode(feedId, e, id);
}

// An episode follows its feed until someone edits it in Studio.
async function updateEpisode(feedId: string, e: Episode, old: string | null, id: string | null) {
  const text = textOf(e);
  if (text === old) return;
  await run("update podcast_episodes set text = ? where feed_id = ? and guid = ?", [text, feedId, e.guid]);
  if (!old || !id) return;
  const { rowsAffected } = await run("update videos set title = ?, description = ?, updated_at = ? where id = ? and title || char(10) || description = ?", [e.title, e.description, Date.now(), id, old]);
  if (rowsAffected) await indexVideo(id);
}

export async function resumeEpisodes() {
  const { rows } = await run(
    "select e.feed_id, e.guid, e.video_id, f.url, v.status from podcast_episodes e join podcast_feeds f on f.id = e.feed_id join videos v on v.id = e.video_id where v.status = 'processing' or v.finishing = 1 order by v.created_at",
  );
  const feeds = new Map<string, Feed | null>();
  for (const r of rows) {
    const url = r.url as string;
    if (!feeds.has(url)) feeds.set(url, await fetchFeed(url).catch(() => null));
    const feed = feeds.get(url);
    const episode = feed?.episodes.find((e) => e.guid === r.guid);
    const id = r.video_id as string;
    if (r.status === "ready") runJob(`podcast:${id}`, () => (episode ? publishEpisode(r.feed_id as string, episode, id) : Promise.resolve()).then(() => finishVideo(id)));
    else if (episode) renderEpisode(r.feed_id as string, episode, id);
    else if (feed) await run("update videos set status = 'failed', error = 'This episode is no longer in your RSS feed.' where id = ?", [id]);
  }
}

async function publishEpisode(feedId: string, e: Episode, id: string) {
  const { rows } = await run("select visibility from podcast_feeds where id = ?", [feedId]);
  const visibility = (rows[0]?.visibility ?? "private") as Visibility;
  const now = Date.now();
  const { rowsAffected } = await run("update videos set visibility = ?, published_at = ?, updated_at = ? where id = ? and status = 'ready' and published_at is null and blocked_by is null", [
    visibility,
    Math.min(e.published, now),
    now,
    id,
  ]);
  if (!rowsAffected) return;
  await indexVideo(id);
  if (visibility === "public" && now - e.published < 2 * 24 * HOUR) await notifySubscribers(id);
}

const EPISODES = "from podcast_episodes e join videos v on v.id = e.video_id where e.feed_id = f.id";
export const WAITING = `(select count(*) ${EPISODES} and v.status not in ('ready', 'failed'))`;
export const UNPUBLISHED = `(f.visibility = 'private' and (select max(v.status = 'ready') and not max(v.visibility != 'private') ${EPISODES}))`;

async function tellWhenReady(feedId: string) {
  const { rows } = await run(`select p.user_id from podcast_feeds f join playlists p on p.id = f.playlist_id where f.id = ? and ${UNPUBLISHED} and ${WAITING} = 0`, [feedId]);
  if (rows[0]) await notify({ userId: rows[0].user_id as string, type: "podcast_ready", actorChannelId: null });
}

async function drawEpisode(feedId: string, e: Episode, out: string) {
  const { rows } = await run("select image_id from podcast_feeds where id = ?", [feedId]);
  const dir = path.dirname(out);
  await mkdir(dir, { recursive: true });
  const [raw, audio, frame] = ["episode.audio", "episode.m4a", "episode.jpg"].map((name) => path.join(dir, name));
  const ffmpeg = (...args: string[]) => exec("ffmpeg", ["-nostdin", "-loglevel", "error", "-y", ...args]);
  try {
    const art = rows[0]?.image_id ? await mediaFile(rows[0].image_id as string) : null;
    await writeFile(frame, await still(art ? await readFile(art.file) : null));
    await download(e.audio, raw);
    await ffmpeg("-i", raw, "-vn", "-c:a", "aac", "-b:a", "128k", audio);
    const { stdout } = await exec("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio]);
    await ffmpeg("-loop", "1", "-framerate", "2", "-t", stdout.trim(), "-i", frame, "-i", audio, "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage", "-pix_fmt", "yuv420p", "-c:a", "copy", "-f", "mp4", out);
  } finally {
    await Promise.all([raw, audio, frame].map((file) => rm(file, { force: true })));
  }
}

const renderEpisode = (feedId: string, e: Episode, id: string) =>
  runJob(`podcast:${id}`, async () => {
    const source = path.join(videoDir(id), "source");
    try {
      await drawEpisode(feedId, e, source);
      await processVideo(id, source, undefined, () => publishEpisode(feedId, e, id));
    } catch (err) {
      await run("update videos set status = 'failed', error = ?, updated_at = ? where id = ?", [String((err as Error).message).slice(0, 500), Date.now(), id]);
      throw err;
    } finally {
      await tellWhenReady(feedId);
    }
  });

export async function syncFeed(feedId: string) {
  const { rows } = await run("select url, since, created_at from podcast_feeds where id = ?", [feedId]);
  if (!rows[0]) return 0;
  const feed = await fetchFeed(rows[0].url as string);
  await run("update podcast_feeds set checked_at = ? where id = ?", [Date.now(), feedId]);
  const { rows: known } = await run("select guid, text, video_id from podcast_episodes where feed_id = ?", [feedId]);
  const seen = new Map(known.map((r) => [r.guid as string, r]));
  const have = feed.episodes.filter((e) => seen.has(e.guid));
  for (const e of have) await updateEpisode(feedId, e, seen.get(e.guid)!.text as string | null, seen.get(e.guid)!.video_id as string | null);
  const since = seen.size ? Math.max(0, ...have.map((e) => e.published)) || Number(rows[0].created_at) : Number(rows[0].since);
  const fresh = feed.episodes
    .filter((e) => !seen.has(e.guid) && e.published > since)
    .sort((a, b) => b.published - a.published)
    .slice(0, seen.size ? undefined : FIRST)
    .reverse();
  for (const e of fresh) await importEpisode(feedId, e);
  return fresh.length;
}

export async function readFeed(channelId: string, url: string) {
  const { rows } = await run("select 1 from podcast_feeds where channel_id = ? and url = ?", [channelId, url]);
  if (rows.length) return { error: "You've already added this RSS feed" };
  const feed = await fetchFeed(url).catch((e: Error) => ({ error: `We couldn't read that RSS feed. ${e.message}` }));
  if ("error" in feed) return feed;
  return feed.title && feed.episodes.length ? feed : { error: "That RSS feed doesn't have any audio episodes" };
}

async function artwork(url: string | null, userId: string) {
  try {
    const res = url && (await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(20_000) }));
    return res && res.ok ? (await saveImage(Buffer.from(await res.arrayBuffer()), userId, { width: 1400, height: 1400 }, "podcasts")).id : null;
  } catch {
    return null;
  }
}

export async function submitFeed(channelId: string, userId: string, url: string, { since, paid }: { since: number; paid: boolean }) {
  const feed = await readFeed(channelId, url);
  if ("error" in feed) return feed;
  const image = await artwork(feed.image, userId);
  const playlist = await createPlaylist(userId, feed.title, "private", feed.description);
  await updatePlaylist(userId, playlist, { format: "podcast", ...(image && { image_id: image }) });
  const id = newId();
  await run("insert into podcast_feeds (id, channel_id, playlist_id, url, title, image_id, visibility, since, paid, created_at) values (?, ?, ?, ?, ?, ?, 'private', ?, ?, ?)", [
    id,
    channelId,
    playlist,
    url,
    feed.title,
    image,
    since,
    paid ? 1 : 0,
    Date.now(),
  ]);
  return { id: playlist, title: feed.title, episodes: await syncFeed(id) };
}

export async function publishFeed(channelId: string, userId: string, playlistId: string) {
  const { rows } = await run("select id from podcast_feeds where playlist_id = ? and channel_id = ?", [playlistId, channelId]);
  if (!rows[0]) return false;
  const { rows: videos } = await run(
    `update videos set visibility = 'public', updated_at = ? where id in (select video_id from podcast_episodes where feed_id = ?)
       and status = 'ready' and visibility = 'private' and scheduled_at is null and blocked_by is null returning id`,
    [Date.now(), rows[0].id],
  );
  for (const v of videos) await indexVideo(v.id as string);
  await updatePlaylist(userId, playlistId, { visibility: "public" });
  await run("update podcast_feeds set visibility = 'public' where id = ?", [rows[0].id]);
  return true;
}

export const updateFeed = (channelId: string, playlistId: string, { visibility, paid }: { visibility: Visibility; paid: boolean }) =>
  run("update podcast_feeds set visibility = ?, paid = ? where playlist_id = ? and channel_id = ?", [visibility, paid ? 1 : 0, playlistId, channelId]);

export const disconnectFeed = (channelId: string, playlistId: string) => run("delete from podcast_feeds where playlist_id = ? and channel_id = ?", [playlistId, channelId]);

export async function reuploadEpisode(channelId: string, videoId: string) {
  const { rows } = await run("select e.feed_id, e.guid, f.url, v.status from podcast_episodes e join podcast_feeds f on f.id = e.feed_id join videos v on v.id = e.video_id where e.video_id = ? and f.channel_id = ?", [videoId, channelId]);
  const r = rows[0];
  if (!r) return { error: "This video isn't from an RSS feed" };
  if (r.status !== "ready" && r.status !== "failed") return { error: "This episode is still uploading" };
  const feed = await fetchFeed(r.url as string).catch((e: Error) => ({ error: `We couldn't read your RSS feed. ${e.message}` }));
  if ("error" in feed) return feed;
  const episode = feed.episodes.find((e) => e.guid === r.guid);
  if (!episode) return { error: "This episode is no longer in your RSS feed" };
  const feedId = r.feed_id as string;
  if (r.status === "ready") return (await startEdit(videoId, { build: (out) => drawEpisode(feedId, episode, out) })) ? { ok: true as const } : { error: "This episode is still uploading" };
  await run("update videos set status = 'processing', progress = 0, error = null, updated_at = ? where id = ?", [Date.now(), videoId]);
  renderEpisode(feedId, episode, videoId);
  return { ok: true as const };
}

export async function syncFeeds() {
  const { rows } = await run("select id from podcast_feeds where checked_at is null or checked_at < ?", [Date.now() - HOUR]);
  for (const r of rows) await syncFeed(r.id as string).catch((e: Error) => console.error(`podcast feed ${r.id}:`, e.message));
}
