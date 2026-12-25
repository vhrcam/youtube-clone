import "server-only";
import { run } from "./db";
import { thumbnailUrl } from "./videos";

const DAY = 86_400_000;
const HOUR = 3_600_000;

type Scope = { channelId: string } | { videoId: string };

const scopeSql = (scope: Scope) => ("videoId" in scope ? ["vv.video_id = ?", scope.videoId] : ["v.channel_id = ?", scope.channelId]) as [string, string];

export const daysAgo = (now: number, days: number) => new Date(now).setHours(0, 0, 0, 0) - (days - 1) * DAY;

export async function daily(scope: Scope, days: number, now: number) {
  const [where, arg] = scopeSql(scope);
  const start = daysAgo(now, days);
  const { rows } = await run(
    `select cast((vv.created_at - ?) / ${DAY} as integer) bucket, count(*) views, sum(vv.watch_seconds) seconds
     from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? group by bucket`,
    [start, arg, start],
  );
  const views = Array<number>(days).fill(0);
  const hours = Array<number>(days).fill(0);
  for (const r of rows) {
    const i = Number(r.bucket);
    if (i >= 0 && i < days) {
      views[i] = Number(r.views);
      hours[i] = Number(r.seconds) / 3600;
    }
  }
  const subs = Array<number>(days).fill(0);
  if ("channelId" in scope) {
    const s = await run(`select cast((created_at - ?) / ${DAY} as integer) bucket, count(*) n from subscriptions where channel_id = ? and created_at >= ? group by bucket`, [start, scope.channelId, start]);
    for (const r of s.rows) {
      const i = Number(r.bucket);
      if (i >= 0 && i < days) subs[i] = Number(r.n);
    }
  }
  const labels = Array.from({ length: days }, (_, i) => start + i * DAY);
  return { labels, views, hours, subs };
}

export async function totals(scope: Scope, from: number, to: number) {
  const [where, arg] = scopeSql(scope);
  const { rows } = await run(
    `select count(*) views, coalesce(sum(vv.watch_seconds), 0) seconds from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? and vv.created_at < ?`,
    [arg, from, to],
  );
  const subs = "channelId" in scope ? await run("select count(*) n from subscriptions where channel_id = ? and created_at >= ? and created_at < ?", [scope.channelId, from, to]) : null;
  return { views: Number(rows[0].views), hours: Number(rows[0].seconds) / 3600, subs: Number(subs?.rows[0].n ?? 0) };
}

export async function realtime(scope: Scope, now: number) {
  const [where, arg] = scopeSql(scope);
  const start = now - 48 * HOUR;
  const { rows } = await run(
    `select cast((vv.created_at - ?) / ${HOUR} as integer) bucket, count(*) n from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? group by bucket`,
    [start, arg, start],
  );
  const hours = Array<number>(48).fill(0);
  for (const r of rows) {
    const i = Number(r.bucket);
    if (i >= 0 && i < 48) hours[i] = Number(r.n);
  }
  return hours;
}

export async function topContent(channelId: string, from: number, limit = 5) {
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, v.duration, count(*) views, sum(vv.watch_seconds) seconds
     from video_views vv join videos v on v.id = vv.video_id where v.channel_id = ? and vv.created_at >= ?
     group by v.id order by views desc limit ?`,
    [channelId, from, limit],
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

export const SOURCE_LABELS: Record<string, string> = {
  browse: "Browse features",
  suggested: "Suggested videos",
  search: "YouTube search",
  channel: "Channel pages",
  playlist: "Playlists",
  shorts: "Shorts feed",
  direct: "Direct or unknown",
  ad: "YouTube advertising",
};

export async function trafficSources(scope: Scope, from: number) {
  const [where, arg] = scopeSql(scope);
  const { rows } = await run(
    `select coalesce(vv.source, 'direct') source, count(*) n from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? group by source order by n desc`,
    [arg, from],
  );
  const total = rows.reduce((sum, r) => sum + Number(r.n), 0);
  return rows.map((r) => ({ label: SOURCE_LABELS[r.source as string] ?? "Other YouTube features", views: Number(r.n), share: total ? Number(r.n) / total : 0 }));
}

export async function retentionCurve(videoId: string) {
  const { rows } = await run("select bucket, count from retention where video_id = ? order by bucket", [videoId]);
  if (!rows.length) return null;
  const counts = Array<number>(100).fill(0);
  for (const r of rows) counts[Number(r.bucket)] = Number(r.count);
  const base = Math.max(1, counts[0] || Math.max(...counts));
  return counts.map((c) => Math.min(1.2, c / base));
}

export async function contentTable(channelId: string, from: number) {
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, v.duration, v.is_short, v.published_at,
       count(vv.id) views, coalesce(sum(vv.watch_seconds), 0) seconds
     from videos v left join video_views vv on vv.video_id = v.id and vv.created_at >= ?
     where v.channel_id = ? and v.status = 'ready' group by v.id order by views desc`,
    [from, channelId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
    duration: Number(r.duration),
    isShort: Boolean(r.is_short),
    publishedAt: r.published_at == null ? null : Number(r.published_at),
    views: Number(r.views),
    hours: Number(r.seconds) / 3600,
    avgDuration: Number(r.seconds) / Math.max(1, Number(r.views)),
  }));
}

export const WHO = "case when vv.viewer = 'seed' then 'seed' || substr(vv.id, 1, 2) else coalesce(vv.user_id, vv.viewer, vv.id) end";

export async function reach(scope: Scope, days: number, now: number) {
  const [where, arg] = scopeSql(scope);
  const start = daysAgo(now, days);
  const [shown, viewers, everyone] = await Promise.all([
    run(
      `select day, sum(shown) shown, sum(clicks) clicks, sum(seconds) seconds from (
         select i.day, i.count shown, count(w.id) clicks, coalesce(sum(w.watch_seconds), 0) seconds
         from impressions i join videos v on v.id = i.video_id
           left join video_views w on w.video_id = i.video_id and w.source = i.source and w.created_at >= i.first_at and w.created_at < i.day + ${DAY}
         where ${"videoId" in scope ? "v.id" : "v.channel_id"} = ? and i.day >= ? group by i.video_id, i.day, i.source)
       group by day`,
      [arg, start],
    ),
    run(
      `select cast((vv.created_at - ?) / ${DAY} as integer) bucket, count(distinct ${WHO}) n
       from video_views vv join videos v on v.id = vv.video_id where ${where} and vv.created_at >= ? group by bucket`,
      [start, arg, start],
    ),
    run(`select count(distinct ${WHO}) n from video_views vv join videos v on v.id = vv.video_id where ${where} and vv.created_at >= ?`, [arg, start]),
  ]);
  const byDay = () => Array<number>(days).fill(0);
  const out = { impressions: byDay(), ctr: byDay(), viewers: byDay(), total: { impressions: 0, clicks: 0, ctr: 0, hours: 0, viewers: Number(everyone.rows[0].n) } };
  const rate = (clicks: number, impressions: number) => (impressions ? Math.min(100, (clicks / impressions) * 100) : 0);
  for (const r of shown.rows) {
    const i = Math.round((Number(r.day) - start) / DAY);
    out.impressions[i] = Number(r.shown);
    out.ctr[i] = rate(Number(r.clicks), Number(r.shown));
    out.total.impressions += Number(r.shown);
    out.total.clicks += Number(r.clicks);
    out.total.hours += Number(r.seconds) / 3600;
  }
  out.total.ctr = rate(out.total.clicks, out.total.impressions);
  for (const r of viewers.rows) if (Number(r.bucket) < days) out.viewers[Number(r.bucket)] = Number(r.n);
  return out;
}

export async function watchFromSubscribers(scope: Scope, from: number) {
  const [where, arg] = scopeSql(scope);
  const { rows } = await run(
    `select sum(vv.watch_seconds) total, sum(case when s.user_id is null then 0 else vv.watch_seconds end) subscribed
     from video_views vv join videos v on v.id = vv.video_id left join subscriptions s on s.user_id = vv.user_id and s.channel_id = v.channel_id
     where ${where} and vv.created_at >= ?`,
    [arg, from],
  );
  return Number(rows[0].total) ? Number(rows[0].subscribed) / Number(rows[0].total) : null;
}

export async function audience(scope: Scope, from: number) {
  const [where, arg] = scopeSql(scope);
  const { rows } = await run(
    `select ${WHO} who, count(*) n, min(vv.created_at) first_seen,
       max(case when vv.user_id is not null and exists (select 1 from subscriptions s where s.user_id = vv.user_id and s.channel_id = v.channel_id) then 1 else 0 end) subscribed
     from video_views vv join videos v on v.id = vv.video_id
     where ${where} and vv.created_at >= ? group by who`,
    [arg, from],
  );
  const unique = rows.length;
  const returning = rows.filter((r) => Number(r.n) > 1).length;
  const subscribed = rows.filter((r) => Number(r.subscribed)).length;
  const views = rows.reduce((sum, r) => sum + Number(r.n), 0);
  return { unique, returning, newViewers: unique - returning, subscribed, views };
}

export async function viewerHours(channelId: string, from: number) {
  const { rows } = await run(
    `select cast(strftime('%w', vv.created_at / 1000, 'unixepoch', 'localtime') as integer) dow,
       cast(strftime('%H', vv.created_at / 1000, 'unixepoch', 'localtime') as integer) hour, count(*) n
     from video_views vv join videos v on v.id = vv.video_id where v.channel_id = ? and vv.created_at >= ? group by dow, hour`,
    [channelId, from],
  );
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const r of rows) grid[Number(r.dow)][Number(r.hour)] = Number(r.n);
  return grid;
}
