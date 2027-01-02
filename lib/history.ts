import "server-only";
import { withTests } from "./abTests";
import { batch, run } from "./db";
import { removeChat } from "./livestream";
import { VISIBLE } from "./playlists";
import { CARD_COLUMNS, thumbnailUrl, toCard, type VideoCard } from "./videos";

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

const TYPES = new Map([
  ["Videos", "v.is_short = 0"],
  ["Shorts", "v.is_short = 1"],
  ["Podcasts", "v.id in (select i.video_id from playlist_items i join playlists p on p.id = i.playlist_id where p.format = 'podcast' and p.visibility = 'public')"],
  ["Music", "v.category = 'Music'"],
]);

export const HISTORY_CHIPS = ["All", ...TYPES.keys()];

type HistoryOptions = { query?: string; type?: string; before?: number | null; now: number; limit?: number };

export async function historyPage(userId: string, { query = "", type = "All", before = null, now, limit = 40 }: HistoryOptions) {
  const args: (string | number)[] = [userId];
  let where = `h.user_id = (select id from me) and ${VISIBLE}`;
  if (TYPES.has(type)) where += ` and ${TYPES.get(type)}`;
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
  const items: HistoryItem[] = await withTests(
    rows.slice(0, limit).map((r) => ({
      ...toCard(r),
      description: r.description as string,
      watchedAt: Number(r.watched_at),
      day: dayLabel(Number(r.watched_at), now),
    })),
    userId,
  );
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

export async function searchHistoryPaused(userId: string) {
  const { rows } = await run("select search_history_paused from users where id = ?", [userId]);
  return Boolean(rows[0]?.search_history_paused);
}

export async function pauseSearchHistory(userId: string, paused: boolean) {
  await run("update users set search_history_paused = ? where id = ?", [paused ? 1 : 0, userId]);
}

export type ActivityKind = "youtube" | "comments" | "chat" | "posts";

export type ActivityItem = {
  id: string;
  at: number;
  day: string;
  time: string;
  when: string;
  verb: string;
  title: string;
  href: string;
  sub: { text: string; href: string } | null;
  text: string | null;
  note: string | null;
  thumb: { src: string; duration: number } | null;
};

type ActivityOptions = { before?: number | null; now: number; limit?: number };

function activityDay(ms: number, now: number) {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  const date = new Date(ms);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(date.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
}

function activity(id: string, at: number, now: number, fields: Pick<ActivityItem, "verb" | "title" | "href"> & Partial<ActivityItem>): ActivityItem {
  const date = new Date(at);
  return {
    id,
    at,
    day: activityDay(at, now),
    time: date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    when: date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }),
    sub: null,
    text: null,
    note: null,
    thumb: null,
    ...fields,
  };
}

const paged = (items: ActivityItem[], limit: number) => ({ items: items.slice(0, limit), next: items.length > limit ? items[limit - 1].at : null });

export async function youtubeActivity(userId: string, { query = "", before = null, now, limit = 30 }: ActivityOptions & { query?: string }) {
  const q = query.toLowerCase();
  const { rows } = await run(
    `with me (id) as (select ?)
     select * from (
       select 'w' kind, v.id, v.title, v.duration, v.updated_at, c.name channel_name, c.handle, h.watched_at at
       from watch_history h join videos v on v.id = h.video_id join channels c on c.id = v.channel_id
       where h.user_id = (select id from me) and ${VISIBLE}${q ? " and (instr(lower(v.title), ?) > 0 or instr(lower(c.name), ?) > 0)" : ""}
       union all
       select 's', null, s.query, null, null, null, null, s.searched_at
       from search_history s where s.user_id = (select id from me)${q ? " and instr(s.query, ?) > 0" : ""}
     )${before ? " where at < ?" : ""} order by at desc limit ?`,
    [userId, ...(q ? [q, q, q] : []), ...(before ? [before] : []), limit + 1],
  );
  const items = rows.map((r) =>
    r.kind === "w"
      ? activity(`w:${r.id}`, Number(r.at), now, {
          verb: "Watched",
          title: r.title as string,
          href: `/watch?v=${r.id}`,
          sub: { text: r.channel_name as string, href: `/@${r.handle}` },
          thumb: { src: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"), duration: Number(r.duration) },
        })
      : activity(`s:${r.title}`, Number(r.at), now, { verb: "Searched for", title: r.title as string, href: `/results?search_query=${encodeURIComponent(r.title as string)}` }),
  );
  return paged(items, limit);
}

export async function commentActivity(channelId: string, { before = null, now, limit = 30 }: ActivityOptions) {
  const { rows } = await run(
    `select c.id, c.text, c.created_at at, c.video_id, c.post_id, c.playlist_id, coalesce(v.title, l.title) title, pc.name post_channel
     from comments c left join videos v on v.id = c.video_id left join playlists l on l.id = c.playlist_id
       left join posts p on p.id = c.post_id left join channels pc on pc.id = p.channel_id
     where c.channel_id = ? and c.status != 'removed'${before ? " and c.created_at < ?" : ""}
     order by c.created_at desc limit ?`,
    [channelId, ...(before ? [before] : []), limit + 1],
  );
  const items = rows.map((r) =>
    activity(
      `c:${r.id}`,
      Number(r.at),
      now,
      r.post_id
        ? { verb: "Commented on a post by", title: r.post_channel as string, href: `/post/${r.post_id}?lc=${r.id}`, text: r.text as string }
        : { verb: "Commented on", title: r.title as string, href: `${r.playlist_id ? `/playlist?list=${r.playlist_id}` : `/watch?v=${r.video_id}`}&lc=${r.id}`, text: r.text as string },
    ),
  );
  return paged(items, limit);
}

export async function chatActivity(channelId: string, { before = null, now, limit = 30 }: ActivityOptions) {
  const { rows } = await run(
    `select l.id, l.text, l.created_at at, l.video_id, v.title, v.live, v.live_started_at, v.premiere_at
     from live_chat l join videos v on v.id = l.video_id
     where l.channel_id = ?${before ? " and l.created_at < ?" : ""} order by l.created_at desc limit ?`,
    [channelId, ...(before ? [before] : []), limit + 1],
  );
  const items = rows.map((r) => {
    const at = Number(r.at);
    const start = r.live === "ended" ? Number(r.live_started_at) : r.premiere_at != null ? Number(r.premiere_at) : 0;
    const t = start && at > start ? Math.floor((at - start) / 1000) : 0;
    return activity(`l:${r.id}`, at, now, { verb: "Chatted on", title: r.title as string, href: `/watch?v=${r.video_id}${t ? `&t=${t}s` : ""}`, text: r.text as string });
  });
  return paged(items, limit);
}

export async function postActivity(userId: string, { before = null, now, limit = 30 }: ActivityOptions) {
  const { rows } = await run(
    `select a.kind, a.post_id, a.value, a.option, a.at, p.text, p.poll, c.name
     from (select 'r' kind, post_id, value, null option, created_at at from post_reactions where user_id = ?
           union all select 'v', post_id, null, option, created_at from poll_votes where user_id = ?) a
       join posts p on p.id = a.post_id join channels c on c.id = p.channel_id
     ${before ? "where a.at < ? " : ""}order by a.at desc limit ?`,
    [userId, userId, ...(before ? [before] : []), limit + 1],
  );
  const items = rows.map((r) => {
    const base = { title: r.name as string, href: `/post/${r.post_id}`, text: (r.text as string) || null };
    if (r.kind === "r") return activity(`r:${r.post_id}`, Number(r.at), now, { ...base, verb: Number(r.value) === 1 ? "Liked a post by" : "Disliked a post by" });
    const poll = (r.poll ? JSON.parse(r.poll as string) : { options: [] }) as { options: string[]; answer?: number };
    const quiz = poll.answer != null;
    return activity(`v:${r.post_id}`, Number(r.at), now, {
      ...base,
      verb: quiz ? "Answered a quiz by" : "Voted in a poll by",
      note: `${quiz ? "Your answer" : "Your vote"}: ${poll.options[Number(r.option)] ?? ""}`,
    });
  });
  return paged(items, limit);
}

export async function removeChatMessage(userId: string, id: string) {
  const { rows } = await run("select l.video_id from live_chat l join channels c on c.id = l.channel_id where l.id = ? and c.user_id = ?", [id, userId]);
  if (rows[0]) await removeChat(rows[0].video_id as string, [id]);
}

export async function removeVote(userId: string, postId: string) {
  await run("delete from poll_votes where post_id = ? and user_id = ?", [postId, userId]);
}

export async function deleteYoutubeActivity(userId: string, from: number, to: number) {
  await batch([
    { sql: "delete from watch_history where user_id = ? and watched_at >= ? and watched_at < ?", args: [userId, from, to] },
    { sql: "delete from search_history where user_id = ? and searched_at >= ? and searched_at < ?", args: [userId, from, to] },
  ]);
}
