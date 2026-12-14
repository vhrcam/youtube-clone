import "server-only";
import { run } from "./db";
import { VISIBLE } from "./playlists";
import { CARD_COLUMNS, toCard, type VideoCard } from "./videos";

export type HistoryItem = VideoCard & { description: string; watchedAt: number; day: string };

const DAY = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function dayLabel(ms: number, now: number) {
  const date = new Date(ms);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const start = new Date(ms);
  start.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - start.getTime()) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return WEEKDAYS[date.getDay()];
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

export async function historyPage(userId: string, { query = "", before = null, now, limit = 40 }: { query?: string; before?: number | null; now: number; limit?: number }) {
  const args: (string | number)[] = [userId];
  let where = `h.user_id = (select id from me) and ${VISIBLE}`;
  if (query) {
    where += " and (instr(lower(v.title), lower(?)) > 0 or instr(lower(c.name), lower(?)) > 0)";
    args.push(query, query);
  }
  if (before) {
    where += " and h.watched_at < ?";
    args.push(before);
  }
  args.push(limit + 1);
  const { rows } = await run(
    `with me (id) as (select ?)
     select ${CARD_COLUMNS}, h.position, h.watched_at, v.description
     from watch_history h join videos v on v.id = h.video_id join channels c on c.id = v.channel_id
     where ${where} order by h.watched_at desc limit ?`,
    args,
  );
  const items: HistoryItem[] = rows.slice(0, limit).map((r) => ({
    ...toCard(r),
    description: r.description as string,
    watchedAt: Number(r.watched_at),
    day: dayLabel(Number(r.watched_at), now),
  }));
  return { items, next: rows.length > limit ? items[items.length - 1].watchedAt : null };
}

export async function removeFromHistory(userId: string, videoId: string) {
  await run("delete from watch_history where user_id = ? and video_id = ?", [userId, videoId]);
}

export async function clearHistory(userId: string) {
  await run("delete from watch_history where user_id = ?", [userId]);
}

export async function pauseHistory(userId: string, paused: boolean) {
  await run("update users set history_paused = ? where id = ?", [paused ? 1 : 0, userId]);
}
