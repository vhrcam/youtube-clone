import "server-only";
import type { InStatement } from "@libsql/client";
import { batch, run } from "./db";
import { newId } from "./ids";
import { toMessages } from "./livestream";
import { newView } from "./visitor";

export function parseStart(t: unknown) {
  if (typeof t !== "string") return 0;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

const SOURCES = ["browse", "search", "suggested", "channel", "playlist", "shorts", "sound", "endscreen", "card", "notification", "inbox", "external", "ad", "direct"];

export type Watcher = { userId: string | null; viewer: string | null; record: boolean };

const countsAfter = (duration: number, isShort: boolean) => (isShort ? 0 : duration > 0 ? Math.min(30, duration * 0.9) : 30);

const history = (userId: string, videoId: string, position: number, finished: boolean, at?: number): InStatement => ({
  sql: `insert into watch_history (user_id, video_id, position, finished, watched_at) values (?, ?, ?, ?, ?)
        on conflict (user_id, video_id) do update set position = excluded.position, finished = max(finished, excluded.finished)${at ? ", watched_at = excluded.watched_at" : ""}`,
  args: [userId, videoId, position, Number(finished), at ?? Date.now()],
});

async function viewList(list: string | null, videoId: string, userId: string | null) {
  if (!list || !/^[\w-]{2,64}$/.test(list)) return null;
  if (list === "LL" || list.startsWith("RD") || list.startsWith("OL")) return list;
  const id = list === "WL" ? (userId ? `WL${userId}` : null) : list;
  if (!id) return null;
  const { rows } = await run("select 1 from playlist_items where playlist_id = ? and video_id = ?", [id, videoId]);
  return rows.length ? id : null;
}

// What's behind the source: the words searched for, the other site, or the video that led here.
function detailOf(source: string, detail: unknown) {
  if (typeof detail !== "string") return null;
  if (source === "search") return detail.trim().toLowerCase().slice(0, 100) || null;
  if (source === "external") return /^[\w.-]{1,100}$/.test(detail) ? detail.toLowerCase().replace(/^www\./, "") : null;
  return ["suggested", "endscreen", "card"].includes(source) && /^[\w-]{11}$/.test(detail) ? detail : null;
}

export async function startView(videoId: string, who: Watcher, from: { source: string; detail: unknown; list: string | null }, position: number) {
  const [{ rows }, listId] = await Promise.all([run("select is_short from videos where id = ? and (status = 'ready' or live = 'ended')", [videoId]), viewList(from.list, videoId, who.userId)]);
  if (!rows[0]) return null;
  const id = newId();
  const now = Date.now();
  const source = SOURCES.includes(from.source) ? from.source : "direct";
  const statements: InStatement[] = [
    await newView({ id, videoId, userId: who.userId, viewer: who.userId ? null : who.viewer, source, detail: detailOf(source, from.detail), listId, at: now }),
  ];
  if (rows[0].is_short) statements.push({ sql: "update videos set views = views + 1 where id = ?", args: [videoId] });
  if (who.userId && who.record) statements.push(history(who.userId, videoId, position, false, now));
  await batch(statements);
  return id;
}

export async function trackView(viewId: string, videoId: string, who: Watcher, beat: { position: number; watched: number; buckets: number[]; subtitles: string | null }) {
  const { rows } = await run(
    `select w.watch_seconds, v.duration, v.is_short, v.live from video_views w join videos v on v.id = w.video_id
     where w.id = ? and w.video_id = ? and (w.user_id = ? or w.viewer = ?)`,
    [viewId, videoId, who.userId, who.viewer],
  );
  const row = rows[0];
  if (!row) return false;
  const before = Number(row.watch_seconds);
  const after = before + Math.min(30, Math.max(0, beat.watched));
  const threshold = countsAfter(Number(row.duration), Boolean(row.is_short));
  const statements: InStatement[] = [{ sql: "update video_views set watch_seconds = ?, subtitles = coalesce(?, subtitles) where id = ?", args: [after, beat.subtitles, viewId] }];
  if (before < threshold && after >= threshold) statements.push({ sql: "update videos set views = views + 1 where id = ?", args: [videoId] });
  for (const bucket of new Set(beat.buckets)) {
    if (!Number.isInteger(bucket) || bucket < 0 || bucket > 99) continue;
    statements.push({
      sql: "insert into retention (video_id, bucket, count) values (?, ?, 1) on conflict (video_id, bucket) do update set count = count + 1",
      args: [videoId, bucket],
    });
  }
  const position = row.live === "live" ? 0 : Math.max(0, beat.position);
  const finished = position > 0 && position >= Number(row.duration) * 0.9;
  if (who.userId && who.record) statements.push(history(who.userId, videoId, position, finished));
  await batch(statements);
  return who.record && finished;
}

export type Heat = { values: number[]; peak: number | null };

export const REPLAY_VIEWS = 10_000;

function average(list: number[], at: number, radius: number) {
  const from = Math.max(0, at - radius);
  const to = Math.min(list.length - 1, at + radius);
  let sum = 0;
  for (let i = from; i <= to; i++) sum += list[i];
  return sum / (to - from + 1);
}

export async function mostReplayed(videoId: string, views: number): Promise<Heat | null> {
  if (views < REPLAY_VIEWS) return null;
  const { rows } = await run("select bucket, count from retention where video_id = ?", [videoId]);
  const counts = Array<number>(100).fill(0);
  for (const r of rows) counts[Number(r.bucket)] = Number(r.count);
  if (Math.max(...counts) < 100) return null;
  const smooth = counts.map((_, b) => average(counts, b, 1));
  const ratio = smooth.map((s, b) => s / (average(smooth, b, 8) || 1));
  const top = Math.max(...ratio.slice(3));
  return {
    values: ratio.map((r) => Math.round(Math.min(1, Math.max(0.06, (r - 0.9) / Math.max(0.05, top - 0.9))) * 1000) / 1000),
    peak: top >= 1.08 ? ratio.indexOf(top, 3) : null,
  };
}

export async function isPrivate(id: string) {
  return (await run("select 1 from videos where id = ? and visibility = 'private'", [id])).rows.length > 0;
}

export async function hasChatReplay(videoId: string) {
  const { rows } = await run("select 1 from live_chat where video_id = ? and kind != 'poll' union all select 1 from live_qna where video_id = ? limit 1", [videoId, videoId]);
  return rows.length > 0;
}

export async function chatReplay(videoId: string) {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, m.kind, m.amount, m.sticker, m.gifter, (m.created_at - coalesce(v.live_started_at, v.premiere_at)) / 1000.0 at_seconds,
       c.id channel_id, c.handle, c.name, c.avatar_id, v.channel_id owner
     from live_chat m join videos v on v.id = m.video_id join channels c on c.id = m.channel_id
     where m.video_id = ? and m.kind != 'poll' order by m.created_at`,
    [videoId],
  );
  return (await toMessages(rows)).map((m, i) => ({ ...m, offset: Math.max(0, Number(rows[i].at_seconds)) }));
}
