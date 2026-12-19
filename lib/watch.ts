import "server-only";
import type { InStatement } from "@libsql/client";
import { batch, run } from "./db";
import { newId } from "./ids";
import { mediaUrl } from "./media";

export function parseStart(t: unknown) {
  if (typeof t !== "string") return 0;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

export const SOURCES = ["browse", "search", "suggested", "channel", "playlist", "shorts", "direct"];

export type Watcher = { userId: string | null; viewer: string | null; record: boolean };

const countsAfter = (duration: number, isShort: boolean) => (isShort ? 0 : duration > 0 ? Math.min(30, duration * 0.9) : 30);

const history = (userId: string, videoId: string, position: number, at?: number): InStatement => ({
  sql: `insert into watch_history (user_id, video_id, position, watched_at) values (?, ?, ?, ?)
        on conflict (user_id, video_id) do update set position = excluded.position${at ? ", watched_at = excluded.watched_at" : ""}`,
  args: [userId, videoId, position, at ?? Date.now()],
});

export async function startView(videoId: string, who: Watcher, source: string, position: number) {
  const { rows } = await run("select is_short from videos where id = ? and status = 'ready'", [videoId]);
  if (!rows[0]) return null;
  const id = newId();
  const now = Date.now();
  const statements: InStatement[] = [
    {
      sql: "insert into video_views (id, video_id, user_id, viewer, source, watch_seconds, created_at) values (?, ?, ?, ?, ?, 0, ?)",
      args: [id, videoId, who.userId, who.userId ? null : who.viewer, SOURCES.includes(source) ? source : "direct", now],
    },
  ];
  if (rows[0].is_short) statements.push({ sql: "update videos set views = views + 1 where id = ?", args: [videoId] });
  if (who.userId && who.record) statements.push(history(who.userId, videoId, position, now));
  await batch(statements);
  return id;
}

export async function trackView(viewId: string, videoId: string, who: Watcher, beat: { position: number; watched: number; buckets: number[] }) {
  const { rows } = await run(
    `select w.watch_seconds, v.duration, v.is_short, v.live from video_views w join videos v on v.id = w.video_id
     where w.id = ? and w.video_id = ? and (w.user_id = ? or w.viewer = ?)`,
    [viewId, videoId, who.userId, who.viewer],
  );
  const row = rows[0];
  if (!row) return;
  const before = Number(row.watch_seconds);
  const after = before + Math.min(30, Math.max(0, beat.watched));
  const threshold = countsAfter(Number(row.duration), Boolean(row.is_short));
  const statements: InStatement[] = [{ sql: "update video_views set watch_seconds = ? where id = ?", args: [after, viewId] }];
  if (before < threshold && after >= threshold) statements.push({ sql: "update videos set views = views + 1 where id = ?", args: [videoId] });
  for (const bucket of new Set(beat.buckets)) {
    if (!Number.isInteger(bucket) || bucket < 0 || bucket > 99) continue;
    statements.push({
      sql: "insert into retention (video_id, bucket, count) values (?, ?, 1) on conflict (video_id, bucket) do update set count = count + 1",
      args: [videoId, bucket],
    });
  }
  if (who.userId && who.record) statements.push(history(who.userId, videoId, row.live === "live" ? 0 : Math.max(0, beat.position)));
  await batch(statements);
}

export async function hasChatReplay(videoId: string) {
  const { rows } = await run("select 1 from live_chat where video_id = ? limit 1", [videoId]);
  return rows.length > 0;
}

export async function chatReplay(videoId: string) {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, (m.created_at - coalesce(v.live_started_at, v.premiere_at)) / 1000.0 at_seconds, c.id channel_id, c.handle, c.name, c.avatar_id
     from live_chat m join videos v on v.id = m.video_id join channels c on c.id = m.channel_id
     where m.video_id = ? order by m.created_at`,
    [videoId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    text: r.text as string,
    createdAt: Number(r.created_at),
    offset: Math.max(0, Number(r.at_seconds)),
    author: { id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null) },
  }));
}
