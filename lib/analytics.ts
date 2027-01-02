import "server-only";
import { placeholders, run } from "./db";
import { PICK_LABEL } from "./endscreenLayout";
import { getEndScreen } from "./endscreens";
import { thumbnailUrl } from "./videos";

const DAY = 86_400_000;
const HOUR = 3_600_000;
export const TYPE = "case when v.is_short = 1 then 'short' when v.live is not null then 'live' else 'video' end";

export type Scope = { channelId: string; entity?: string };

const SETS: Record<string, string> = {
  video: " and v.id = ?",
  group: " and v.id in (select gi.video_id from insight_group_items gi join insight_groups g on g.id = gi.group_id where g.id = ? and g.channel_id = v.channel_id)",
  playlist: " and v.id in (select pi.video_id from playlist_items pi where pi.playlist_id = ?)",
};

export function scopeOf({ channelId, entity = "channel" }: Scope): [string, string[]] {
  const [kind, id] = entity.split(":");
  return kind in SETS ? [`v.channel_id = ?${SETS[kind]}`, [channelId, id]] : ["v.channel_id = ?", [channelId]];
}

export async function realtime(scope: Scope, now: number) {
  const [where, ids] = scopeOf(scope);
  const start = now - 48 * HOUR;
  const { rows } = await run(
    `select cast((vv.created_at - ?) / ${HOUR} as integer) bucket, count(*) n from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? group by bucket`,
    [start, ...ids, start],
  );
  const hours = Array<number>(48).fill(0);
  for (const r of rows) {
    const i = Number(r.bucket);
    if (i >= 0 && i < 48) hours[i] = Number(r.n);
  }
  return hours;
}

export async function topContent(scope: Scope, from: number, to: number, limit = 5) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, v.duration, count(*) views, sum(vv.watch_seconds) seconds
     from video_views vv join videos v on v.id = vv.video_id where ${where} and vv.created_at >= ? and vv.created_at < ?
     group by v.id order by views desc limit ?`,
    [...ids, from, to, limit],
  );
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
    views: Number(r.views),
    avgDuration: Number(r.seconds) / Math.max(1, Number(r.views)),
    duration: Number(r.duration),
  }));
}

export async function playlistTotals(channelId: string, ids: string[], from: number, to: number) {
  const { rows } = ids.length
    ? await run(
        `select pi.playlist_id id, count(*) views, sum(vv.watch_seconds) / 3600 hours from playlist_items pi join videos v on v.id = pi.video_id join video_views vv on vv.video_id = v.id
         where pi.playlist_id in (${placeholders(ids.length)}) and v.channel_id = ? and vv.created_at >= ? and vv.created_at < ? group by 1`,
        [...ids, channelId, from, to],
      )
    : { rows: [] };
  return new Map(rows.map((r) => [r.id as string, { views: Number(r.views), hours: Number(r.hours) }]));
}

export const SOURCE_LABELS: Record<string, string> = {
  browse: "Browse features",
  suggested: "Suggested videos",
  search: "YouTube search",
  channel: "Channel pages",
  playlist: "Playlists",
  shorts: "Shorts feed",
  sound: "Sound pages",
  endscreen: "End screens",
  card: "Video cards",
  notification: "Notifications",
  inbox: "Other app notifications",
  external: "External",
  direct: "Direct or unknown",
  ad: "YouTube advertising",
};

export async function retentionCurve(videoId: string) {
  const { rows } = await run("select bucket, count from retention where video_id = ? order by bucket", [videoId]);
  if (!rows.length) return null;
  const counts = Array<number>(100).fill(0);
  for (const r of rows) counts[Number(r.bucket)] = Number(r.count);
  const base = Math.max(1, counts[0] || Math.max(...counts));
  return counts.map((c) => Math.min(1.2, c / base));
}

export const WHO = "case when vv.viewer = 'seed' then 'seed' || substr(vv.id, 1, 2) else coalesce(vv.user_id, vv.viewer, vv.id) end";

export async function funnel(scope: Scope, from: number, to: number) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select coalesce(sum(shown), 0) shown, coalesce(sum(clicks), 0) clicks, coalesce(sum(seconds), 0) seconds from (
       select i.count shown, count(w.id) clicks, coalesce(sum(w.watch_seconds), 0) seconds
       from impressions i join videos v on v.id = i.video_id left join video_views w on w.video_id = i.video_id and w.source = i.source and w.created_at >= i.first_at and w.created_at < i.day + ${DAY}
       where ${where} and i.day >= ? and i.day < ? group by i.video_id, i.day, i.source)`,
    [...ids, from, to],
  );
  const [impressions, clicks] = [Number(rows[0].shown), Number(rows[0].clicks)];
  return { impressions, clicks, ctr: impressions ? Math.min(100, (clicks / impressions) * 100) : 0, hours: Number(rows[0].seconds) / 3600 };
}

export async function bellsSent(videoId: string) {
  const { rows } = await run(
    `select count(distinct s.user_id) eligible, count(distinct n.user_id) sent, count(distinct vv.id) views from videos v
       join subscriptions s on s.channel_id = v.channel_id and s.notify = 'all'
       join users u on u.id = s.user_id and u.notify_subscriptions = 1
       left join notifications n on n.user_id = s.user_id and n.video_id = v.id and n.type in ('upload', 'live', 'premiere_upcoming')
       left join video_views vv on vv.user_id = s.user_id and vv.video_id = v.id and vv.source = 'notification'
     where v.id = ? and (n.id is not null or s.created_at < coalesce(v.published_at, v.created_at))`,
    [videoId],
  );
  return { eligible: Number(rows[0].eligible), sent: Number(rows[0].sent), views: Number(rows[0].views) };
}

export async function elementRates(videoId: string, from: number, to: number) {
  const [elements, { rows }] = await Promise.all([
    getEndScreen(videoId),
    run("select element_id, sum(shown) shown, sum(clicked) clicked from element_stats where video_id = ? and day >= ? and day < ? group by 1", [videoId, from, to]),
  ]);
  const targets = elements.flatMap((e) => e.target ?? []);
  const names = targets.length
    ? await run(
        `select id, title name from videos where id in (${placeholders(targets.length)}) union all select id, title from playlists where id in (${placeholders(targets.length)}) union all select id, name from channels where id in (${placeholders(targets.length)})`,
        [...targets, ...targets, ...targets],
      )
    : { rows: [] };
  return elements.map((e) => {
    const r = rows.find((x) => x.element_id === e.id);
    const name = names.rows.find((x) => x.id === e.target)?.name as string | undefined;
    return { label: e.kind === "subscribe" ? "Subscribe" : (name ?? PICK_LABEL[e.pick ?? "best"]), share: Math.min(1, Number(r?.clicked ?? 0) / Math.max(1, Number(r?.shown ?? 0))), shown: Number(r?.shown ?? 0) };
  });
}

export async function publishedCounts(channelId: string, from: number, to: number) {
  const { rows } = await run(
    `select ${TYPE} kind, count(*) n from videos v where v.channel_id = ? and v.visibility = 'public' and v.published_at >= ? and v.published_at < ? group by 1
     union all select 'post', count(*) from posts where channel_id = ? and community_id is null and status = 'published' and scheduled_at is null and created_at >= ? and created_at < ?`,
    [channelId, from, to, channelId, from, to],
  );
  return ["video", "short", "live", "post"].map((kind) => Number(rows.find((r) => r.kind === kind)?.n ?? 0));
}

export async function postImpressions(channelId: string, from: number, to: number) {
  const { rows } = await run("select i.post_id, sum(i.count) n from post_impressions i join posts p on p.id = i.post_id where p.channel_id = ? and i.day >= ? and i.day < ? group by 1", [channelId, from, to]);
  return new Map(rows.map((r) => [r.post_id as string, Number(r.n)]));
}

export async function acrossFormats(scope: Scope, from: number, to: number) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select video, short, live, count(*) n from (select max(${TYPE} = 'video') video, max(${TYPE} = 'short') short, max(${TYPE} = 'live') live
       from video_views vv join videos v on v.id = vv.video_id where ${where} and vv.created_at >= ? and vv.created_at < ? group by ${WHO}) group by 1, 2, 3`,
    [...ids, from, to],
  );
  const viewers = (...kinds: ("video" | "short" | "live")[]) => rows.filter((r) => !kinds.length || kinds.some((k) => r[k])).reduce((n, r) => n + Number(r.n), 0);
  const several = rows.filter((r) => Number(r.video) + Number(r.short) + Number(r.live) > 1).reduce((n, r) => n + Number(r.n), 0);
  return { all: viewers(), video: viewers("video"), short: viewers("short"), live: viewers("live"), several };
}

export async function liveAudiences(channelId: string, from: number, to: number) {
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, v.peak_viewers, (select avg(s.viewers) from live_samples s where s.video_id = v.id) average from videos v
     where v.channel_id = ? and v.live is not null and v.live_started_at >= ? and v.live_started_at < ? order by v.live_started_at desc limit 5`,
    [channelId, from, to],
  );
  return rows.map((r) => ({ id: r.id as string, title: r.title as string, thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"), peak: Number(r.peak_viewers), average: Number(r.average ?? 0) }));
}

// How many viewers are still there 30 seconds into the channel's 10 latest videos.
export async function introHolds(channelId: string) {
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, min(1.0 * later.count / start.count, 1) held from videos v
       join retention start on start.video_id = v.id and start.bucket = 0 and start.count > 0
       join retention later on later.video_id = v.id and later.bucket = cast(3000 / v.duration as integer)
     where v.channel_id = ? and v.is_short = 0 and v.visibility = 'public' and v.duration > 30 order by v.published_at desc limit 10`,
    [channelId],
  );
  const held = rows.map((r) => Number(r.held)).sort((a, b) => a - b);
  return { typical: held[Math.floor(held.length / 2)] ?? 0, videos: rows.map((r) => ({ id: r.id as string, title: r.title as string, thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"), held: Number(r.held) })) };
}

export async function watchFromSubscribers(scope: Scope, from: number, to: number) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select sum(vv.watch_seconds) total, sum(case when s.user_id is null then 0 else vv.watch_seconds end) subscribed
     from video_views vv join videos v on v.id = vv.video_id left join subscriptions s on s.user_id = vv.user_id and s.channel_id = v.channel_id
     where ${where} and vv.created_at >= ? and vv.created_at < ?`,
    [...ids, from, to],
  );
  return Number(rows[0].total) ? Number(rows[0].subscribed) / Number(rows[0].total) : null;
}

export async function audience(scope: Scope, from: number, to: number) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select ${WHO} who, count(*) n, min(vv.created_at) first_seen,
       max(case when vv.user_id is not null and exists (select 1 from subscriptions s where s.user_id = vv.user_id and s.channel_id = v.channel_id) then 1 else 0 end) subscribed
     from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? and vv.created_at < ? group by who`,
    [...ids, from, to],
  );
  const unique = rows.length;
  const returning = rows.filter((r) => Number(r.n) > 1).length;
  const subscribed = rows.filter((r) => Number(r.subscribed)).length;
  const views = rows.reduce((sum, r) => sum + Number(r.n), 0);
  return { unique, returning, newViewers: unique - returning, subscribed, views };
}

export async function viewerHours(scope: Scope, from: number, to: number) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select cast(strftime('%w', vv.created_at / 1000, 'unixepoch', 'localtime') as integer) dow,
       cast(strftime('%H', vv.created_at / 1000, 'unixepoch', 'localtime') as integer) hour, count(*) n
     from video_views vv join videos v on v.id = vv.video_id where ${where} and vv.created_at >= ? and vv.created_at < ? group by dow, hour`,
    [...ids, from, to],
  );
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const r of rows) grid[Number(r.dow)][Number(r.hour)] = Number(r.n);
  return grid;
}
