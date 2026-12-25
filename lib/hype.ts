import "server-only";
import { channelsOf } from "./access";
import { run } from "./db";
import { newId } from "./ids";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

const DAY = 86_400_000;
export const FREE_HYPES = 3;
export const HYPE_DAYS = 7;
export const HYPE_MIN_SUBSCRIBERS = 500;
export const HYPE_MAX_SUBSCRIBERS = 500_000;

export function hypePoints(subscribers: number) {
  const s = Math.min(HYPE_MAX_SUBSCRIBERS, Math.max(HYPE_MIN_SUBSCRIBERS, subscribers));
  return Math.round(7500 * (HYPE_MIN_SUBSCRIBERS / s) ** (Math.log(150) / Math.log(1000)));
}

export function hypeWeekStart(now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export type HypeEntry = { rank: number; points: number; category: string; video: VideoCard };

const WEEK_POINTS = "select video_id, sum(points) points from hypes where created_at > ? group by video_id";

export async function hypeLeaderboard(viewerId: string | null, limit = 100): Promise<HypeEntry[]> {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, v.category, h.points
     from (${WEEK_POINTS}) h join videos v on v.id = h.video_id join channels c on c.id = v.channel_id
     where ${PUBLIC} and c.hype_off = 0 order by h.points desc, v.published_at desc limit ?`,
    [Date.now() - HYPE_DAYS * DAY, limit],
  );
  return rows.map((r, i) => ({ rank: i + 1, points: Number(r.points), category: r.category as string, video: toCard(r) }));
}

export async function hypeRank(videoId: string) {
  const since = Date.now() - HYPE_DAYS * DAY;
  const { rows } = await run(
    `select (select coalesce(sum(points), 0) from hypes where video_id = ? and created_at > ?) mine,
       (select count(*) from (${WEEK_POINTS}) h join videos v on v.id = h.video_id join channels c on c.id = v.channel_id
        where ${PUBLIC} and c.hype_off = 0 and h.points > (select coalesce(sum(points), 0) from hypes where video_id = ? and created_at > ?)) ahead`,
    [videoId, since, since, videoId, since],
  );
  const r = rows[0];
  const rank = Number(r.ahead) + 1;
  return Number(r.mine) > 0 && rank <= 100 ? rank : null;
}

export type HypeState = {
  eligible: boolean;
  reason: string | null;
  points: number;
  left: number;
  mine: number;
  total: number;
  rank: number | null;
  endsAt: number;
};

export async function hypeState(videoId: string, viewerId: string | null): Promise<HypeState | null> {
  const now = Date.now();
  const { rows } = await run(
    `select v.published_at, v.is_short, v.visibility, v.status, v.made_for_kids, v.age_restricted, v.live, v.premiere_at, v.duration,
       c.partner, c.subscriber_count, c.hype_off, c.hidden_at, c.id channel_id,
       (select coalesce(sum(points), 0) from hypes where video_id = v.id) total,
       (select count(*) from hypes where video_id = v.id and user_id = ?) mine,
       (select count(*) from hypes where user_id = ? and created_at >= ?) used
     from videos v join channels c on c.id = v.channel_id where v.id = ?`,
    [viewerId, viewerId, hypeWeekStart(now), videoId],
  );
  const r = rows[0];
  if (!r) return null;
  const published = Number(r.published_at ?? 0);
  const endsAt = published + HYPE_DAYS * DAY;
  const subscribers = Number(r.subscriber_count);
  const premiering = r.premiere_at != null && now < Number(r.premiere_at) + Number(r.duration) * 1000;
  const eligible =
    r.visibility === "public" &&
    r.status === "ready" &&
    r.published_at != null &&
    published <= now &&
    now < endsAt &&
    !r.is_short &&
    !r.made_for_kids &&
    !r.age_restricted &&
    r.live !== "live" &&
    r.live !== "upcoming" &&
    !premiering &&
    r.partner === "partner" &&
    subscribers >= HYPE_MIN_SUBSCRIBERS &&
    subscribers <= HYPE_MAX_SUBSCRIBERS &&
    !r.hype_off &&
    !r.hidden_at;
  const mine = Number(r.mine);
  const left = viewerId ? Math.max(0, FREE_HYPES - Number(r.used)) : FREE_HYPES;
  const reason = !eligible
    ? "This video can't be hyped"
    : !viewerId
      ? "Sign in to hype this video"
      : (await channelsOf(viewerId)).has(r.channel_id as string)
        ? "You can't hype your own video"
        : mine >= FREE_HYPES
          ? "You've already hyped this video 3 times"
          : left === 0
            ? "You've used all 3 of your hypes this week. You'll get more on Monday."
            : null;
  return { eligible, reason, points: hypePoints(subscribers), left, mine, total: Number(r.total), rank: await hypeRank(videoId), endsAt };
}

export async function hype(videoId: string, viewerId: string): Promise<{ state: HypeState } | { error: string }> {
  const state = await hypeState(videoId, viewerId);
  if (!state) return { error: "This video isn't available" };
  if (state.reason) return { error: state.reason };
  await run("insert into hypes (id, user_id, video_id, points, created_at) values (?, ?, ?, ?, ?)", [newId(), viewerId, videoId, state.points, Date.now()]);
  return { state: (await hypeState(videoId, viewerId))! };
}
