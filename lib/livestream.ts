import "server-only";
import path from "node:path";
import { run } from "./db";
import { newId, videoId } from "./ids";
import { videoDir } from "./media";
import { clearViewers, hasHost, publish, viewerCount } from "./live";
import { memberBadges } from "./memberships";
import { superTier } from "./supers";
import { notify } from "./notifications";
import { writeThumbnail } from "./transcode";
import { indexVideo } from "./videos";
import { mediaUrl, UPLOADS } from "./media";

async function placeholderThumbnail(channelId: string) {
  const sharp = (await import("sharp")).default;
  const { rows } = await run("select m.path from channels c join media m on m.id = coalesce(c.banner_id, c.avatar_id) where c.id = ?", [channelId]);
  const art = rows[0]?.path ? path.join(UPLOADS, rows[0].path as string) : null;
  const base = art ? sharp(art).resize(1280, 720, { fit: "cover" }).blur(16).modulate({ brightness: 0.5 }) : sharp({ create: { width: 1280, height: 720, channels: 3, background: "#202020" } });
  return base.jpeg({ quality: 85 }).toBuffer();
}

export async function scheduleStream(channelId: string, title: string, description: string, at: number, category: string) {
  const id = videoId();
  const now = Date.now();
  await run(
    `insert into videos (id, channel_id, title, description, visibility, status, live, live_scheduled_at, published_at, created_at, updated_at, category)
     values (?, ?, ?, ?, 'public', 'ready', 'upcoming', ?, ?, ?, ?, ?)`,
    [id, channelId, title, description, at, now, now, now, category],
  );
  await writeThumbnail(await placeholderThumbnail(channelId), videoDir(id), "auto1", false).catch(() => {});
  await indexVideo(id);
  return id;
}

export async function startScheduledStream(id: string, snapshot: Buffer | null) {
  const now = Date.now();
  const { rows } = await run("update videos set live = 'live', live_started_at = ?, published_at = ?, updated_at = ? where id = ? and live = 'upcoming' returning channel_id", [now, now, now, id]);
  if (!rows.length) return false;
  if (snapshot) await writeThumbnail(snapshot, videoDir(id), "auto1", false).catch(() => {});
  const channelId = rows[0].channel_id as string;
  const users = await run(
    "select user_id from subscriptions where channel_id = ? and notify != 'none' union select user_id from premiere_reminders where video_id = ?",
    [channelId, id],
  );
  for (const u of users.rows) await notify({ userId: u.user_id as string, type: "live", actorChannelId: channelId, videoId: id });
  publish(`live:${id}`, "started", { id });
  return true;
}

export async function startStream(channelId: string, title: string, description: string, snapshot: Buffer | null, category = "People & Blogs") {
  const id = videoId();
  const now = Date.now();
  await run(
    `insert into videos (id, channel_id, title, description, visibility, status, live, live_started_at, published_at, created_at, updated_at, category)
     values (?, ?, ?, ?, 'public', 'ready', 'live', ?, ?, ?, ?, ?)`,
    [id, channelId, title, description, now, now, now, now, category],
  );
  if (snapshot) await writeThumbnail(snapshot, videoDir(id), "auto1", false).catch(() => {});
  await indexVideo(id);
  const subs = await run("select user_id from subscriptions where channel_id = ? and notify != 'none'", [channelId]);
  for (const s of subs.rows) await notify({ userId: s.user_id as string, type: "live", actorChannelId: channelId, videoId: id });
  return id;
}

export async function liveVideo(id: string) {
  const { rows } = await run(
    `select v.id, v.live, v.visibility, v.premiere_at, v.duration, v.chat_slow, v.chat_subscribers, v.chat_members, c.user_id, c.id channel_id
     from videos v join channels c on c.id = v.channel_id where v.id = ?`,
    [id],
  );
  return rows[0] ?? null;
}

export async function endStream(id: string) {
  await run("update videos set live = 'ended', live_ended_at = ?, status = 'uploading', peak_viewers = max(peak_viewers, ?), updated_at = ? where id = ? and live = 'live'", [
    Date.now(),
    viewerCount(id),
    Date.now(),
    id,
  ]);
  clearViewers(id);
  publish(`live:${id}`, "ended", {});
  publish(`broadcast:${id}`, "ended", {});
}

export type ChatExtra = { kind: "super_chat" | "super_sticker" | "milestone"; amount: number; sticker: string | null };

const badgeOf = async (videoIdValue: string, authorId: string) => {
  const { rows } = await run("select channel_id from videos where id = ?", [videoIdValue]);
  const badge = rows[0] ? (await memberBadges(rows[0].channel_id as string, [authorId]))[authorId] : undefined;
  return badge ? { url: badge.url, label: badge.label } : undefined;
};

export async function addChat(videoIdValue: string, channel: { id: string; handle: string; name: string; avatar: string | null }, text: string, extra?: ChatExtra) {
  const message = {
    id: newId(),
    text: text.trim().slice(0, extra ? 350 : 200),
    createdAt: Date.now(),
    author: channel,
    kind: extra?.kind === "milestone" ? ("member" as const) : (extra?.kind ?? ("text" as const)),
    amount: extra?.kind === "milestone" ? undefined : extra?.amount,
    sticker: extra?.sticker ?? undefined,
    badge: await badgeOf(videoIdValue, channel.id),
    milestone: extra?.kind === "milestone" ? { months: extra.amount } : undefined,
  };
  await run("insert into live_chat (id, video_id, channel_id, text, created_at, kind, amount, sticker) values (?, ?, ?, ?, ?, ?, ?, ?)", [
    message.id,
    videoIdValue,
    channel.id,
    message.text,
    message.createdAt,
    extra?.kind ?? "text",
    extra?.amount ?? null,
    extra?.sticker ?? null,
  ]);
  publish(`live:${videoIdValue}`, "chat", message);
  return message;
}

export type ChatSettings = { slow: number; subscribersOnly: boolean; membersOnly?: boolean };
export const SLOW_OPTIONS = [0, 5, 10, 30, 60, 120, 300];

const g = globalThis as typeof globalThis & { __ytTimeouts?: Map<string, number> };
const timeouts = (g.__ytTimeouts ??= new Map());

export const timeoutUser = (videoId: string, channelId: string, ms = 300_000) => timeouts.set(`${videoId}:${channelId}`, Date.now() + ms);
export const timedOutUntil = (videoId: string, channelId: string) => Math.max(0, (timeouts.get(`${videoId}:${channelId}`) ?? 0) - Date.now());

export async function removeChat(videoIdValue: string, ids: string[]) {
  for (const id of ids) await run("delete from live_chat where id = ? and video_id = ?", [id, videoIdValue]);
  publish(`live:${videoIdValue}`, "removed", { ids });
}

export async function removeUserChat(videoIdValue: string, channelId: string) {
  const { rows } = await run("select id from live_chat where video_id = ? and channel_id = ?", [videoIdValue, channelId]);
  await removeChat(videoIdValue, rows.map((r) => r.id as string));
}

export async function setChatSettings(videoIdValue: string, s: ChatSettings) {
  const settings = { slow: SLOW_OPTIONS.includes(s.slow) ? s.slow : 0, subscribersOnly: Boolean(s.subscribersOnly), membersOnly: Boolean(s.membersOnly) };
  await run("update videos set chat_slow = ?, chat_subscribers = ?, chat_members = ? where id = ?", [settings.slow, settings.subscribersOnly ? 1 : 0, settings.membersOnly ? 1 : 0, videoIdValue]);
  publish(`live:${videoIdValue}`, "chatSettings", settings);
  return settings;
}

export type LivePoll = { id: string; question: string; options: string[]; counts: number[]; total: number; ended: boolean; mine: number | null };

async function pollState(pollId: string, userId: string | null | undefined): Promise<LivePoll | null> {
  const { rows } = await run("select id, question, options, ended_at from live_polls where id = ?", [pollId]);
  const p = rows[0];
  if (!p) return null;
  const options = JSON.parse(p.options as string) as string[];
  const [votes, mine] = await Promise.all([
    run("select option, count(*) n from live_poll_votes where poll_id = ? group by option", [pollId]),
    userId ? run("select option from live_poll_votes where poll_id = ? and user_id = ?", [pollId, userId]) : { rows: [] },
  ]);
  const counts = options.map((_, i) => Number(votes.rows.find((v) => Number(v.option) === i)?.n ?? 0));
  return { id: pollId, question: p.question as string, options, counts, total: counts.reduce((a, b) => a + b, 0), ended: p.ended_at != null, mine: mine.rows[0] ? Number(mine.rows[0].option) : null };
}

export async function currentPoll(videoIdValue: string, userId: string | null | undefined) {
  const { rows } = await run("select id from live_polls where video_id = ? order by created_at desc limit 1", [videoIdValue]);
  return rows[0] ? pollState(rows[0].id as string, userId) : null;
}

const broadcastPoll = async (videoIdValue: string, pollId: string) => {
  const poll = await pollState(pollId, null);
  if (poll) publish(`live:${videoIdValue}`, "poll", { ...poll, mine: undefined });
  return poll;
};

export async function startPoll(videoIdValue: string, question: string, options: string[]) {
  const now = Date.now();
  await run("update live_polls set ended_at = ? where video_id = ? and ended_at is null", [now, videoIdValue]);
  const id = newId();
  await run("insert into live_polls (id, video_id, question, options, created_at) values (?, ?, ?, ?, ?)", [id, videoIdValue, question, JSON.stringify(options), now]);
  return broadcastPoll(videoIdValue, id);
}

export async function endPoll(videoIdValue: string) {
  const { rows } = await run("update live_polls set ended_at = ? where video_id = ? and ended_at is null returning id", [Date.now(), videoIdValue]);
  for (const r of rows) await broadcastPoll(videoIdValue, r.id as string);
}

export async function votePoll(videoIdValue: string, pollId: string, userId: string, option: number) {
  const poll = await pollState(pollId, userId);
  if (!poll || poll.ended || option < 0 || option >= poll.options.length) return null;
  await run("insert or ignore into live_poll_votes (poll_id, user_id, option, created_at) values (?, ?, ?, ?)", [pollId, userId, option, Date.now()]);
  await broadcastPoll(videoIdValue, pollId);
  return pollState(pollId, userId);
}

const chatRows = async (videoIdValue: string, where: string, args: (string | number)[], limit: number) => {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, m.kind, m.amount, m.sticker, m.gifter, c.id channel_id, c.handle, c.name, c.avatar_id, v.channel_id owner
     from live_chat m join channels c on c.id = m.channel_id join videos v on v.id = m.video_id
     where m.video_id = ?${where} order by m.created_at desc limit ${limit}`,
    [videoIdValue, ...args],
  );
  const badges = rows.length ? await memberBadges(rows[0].owner as string, rows.map((r) => r.channel_id as string)) : {};
  return rows.reverse().map((r) => {
    const badge = badges[r.channel_id as string];
    return {
      id: r.id as string,
      text: r.text as string,
      createdAt: Number(r.created_at),
      author: { id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null) },
      kind: (r.kind === "gift" || r.kind === "gift_received" || r.kind === "milestone" ? "member" : r.kind) as "text" | "super_chat" | "super_sticker" | "member",
      amount: r.amount == null || r.kind === "gift" || r.kind === "milestone" ? undefined : Number(r.amount),
      milestone: r.kind === "milestone" ? { months: Number(r.amount) } : undefined,
      gift: r.kind === "gift" ? { count: Number(r.amount) } : undefined,
      giftedBy: r.kind === "gift_received" ? (r.gifter as string) : undefined,
      sticker: (r.sticker as string | null) ?? undefined,
      badge: badge ? { url: badge.url, label: badge.label } : undefined,
    };
  });
};

export const recentChat = (videoIdValue: string) => chatRows(videoIdValue, "", [], 100);

export async function chatTickers(videoIdValue: string) {
  const now = Date.now();
  const supers = await chatRows(videoIdValue, " and m.amount >= 500 and m.created_at > ?", [now - 5 * 3_600_000], 50);
  return supers.filter((m) => m.createdAt + superTier(m.amount ?? 0).pin > now);
}

export async function abandonStream(id: string) {
  const { rows } = await run("select live from videos where id = ?", [id]);
  if (rows[0]?.live !== "live") return;
  await run("update videos set live = 'ended', live_ended_at = ?, status = 'failed', error = 'This live stream recording is not available.', updated_at = ? where id = ?", [Date.now(), Date.now(), id]);
  clearViewers(id);
  publish(`live:${id}`, "ended", {});
}

export async function sweepOrphanedStreams() {
  const { rows } = await run("select id from videos where live = 'live' and stream is null");
  for (const r of rows) {
    const id = r.id as string;
    setTimeout(() => {
      if (!hasHost(id)) abandonStream(id).catch(() => {});
    }, 30_000);
  }
}
