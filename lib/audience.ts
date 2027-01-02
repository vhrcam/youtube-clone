import "server-only";
import { type Scope, scopeOf, TYPE, WHO } from "./analytics";
import { run } from "./db";
import { mediaUrl } from "./media";
import { thumbnailUrl } from "./videos";

const DAY = 86_400_000;
const WINDOW = 28;
const YEAR = 365;
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

export type Groups = { fresh: number; casual: number; regular: number };

function bits(mask: number) {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
}

// The viewers of the 28 days up to each day, split by how many months of the year before that they watched the channel. Starts a day early, to compare with.
export async function viewerGroups(scope: Scope, from: number, to: number): Promise<Groups[]> {
  const [where, ids] = scopeOf(scope);
  const days = Math.round((midnight(to - 1) - midnight(from)) / DAY) + 1;
  const start = midnight(from) - (YEAR + WINDOW + 1) * DAY;
  const { rows } = await run(
    `select ${WHO} who, cast((vv.created_at - ?) / ${DAY} as integer) day, max(${where}) hit from video_views vv join videos v on v.id = vv.video_id
     where v.channel_id = ? and vv.created_at >= ? and vv.created_at < ? group by 1, 2 order by 1, 2`,
    [start, ...ids, scope.channelId, start, to],
  );
  const out = Array.from({ length: days + 1 }, () => ({ fresh: 0, casual: 0, regular: 0 }));
  for (let i = 0, next = 0; i < rows.length; i = next) {
    const seen: number[] = [];
    const hits: number[] = [];
    for (next = i; next < rows.length && rows[next].who === rows[i].who; next++) {
      seen.push(Number(rows[next].day));
      if (rows[next].hit) hits.push(Number(rows[next].day));
    }
    out.forEach((groups, d) => {
      const last = YEAR + WINDOW + d;
      const first = last - WINDOW + 1;
      if (!hits.some((day) => day >= first && day <= last)) return;
      let months = 0;
      for (const day of seen) if (day < first && day >= first - YEAR) months |= 1 << Math.floor((first - 1 - day) / 30.5);
      const count = bits(months);
      groups[count > 5 ? "regular" : count ? "casual" : "fresh"]++;
    });
  }
  return out;
}

// What the people who watched in the last 28 days watch on the rest of YouTube.
const viewers = (where: string) => `with mine as materialized (select distinct ${WHO} who from video_views vv join videos v on v.id = vv.video_id where ${where} and vv.created_at >= ?)`;
const THEIRS = `video_views vv join videos v on v.id = vv.video_id join channels c on c.id = v.channel_id where ${WHO} in (select who from mine) and vv.created_at >= ?`;

export async function viewerHours(scope: Scope, now: number) {
  const [where, ids] = scopeOf(scope);
  const since = midnight(now) - WINDOW * DAY;
  const { rows } = await run(
    `${viewers(where)} select cast(strftime('%w', vv.created_at / 1000, 'unixepoch', 'localtime') as integer) dow, cast(strftime('%H', vv.created_at / 1000, 'unixepoch', 'localtime') as integer) hour, count(*) n
     from ${THEIRS} group by 1, 2`,
    [...ids, since, since],
  );
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const r of rows) grid[Number(r.dow)][Number(r.hour)] = Number(r.n);
  return grid;
}

export async function viewerTastes(channelId: string, now: number) {
  const [where, ids] = scopeOf({ channelId });
  const since = midnight(now) - WINDOW * DAY;
  const others = `and v.channel_id != ? and v.visibility = 'public' and c.hidden_at is null`;
  const [formats, channels, videos] = await Promise.all([
    run(`${viewers(where)} select ${TYPE} type, count(distinct ${WHO}) n, (select count(*) from mine) everyone from ${THEIRS} group by 1`, [...ids, since, since]),
    run(
      `${viewers(where)} select c.id, c.handle, c.name, c.avatar_id, c.subscriber_count, count(distinct ${WHO}) n from ${THEIRS} ${others} group by c.id order by n desc limit 5`,
      [...ids, since, since, channelId],
    ),
    run(
      `${viewers(where)} select v.id, v.title, v.updated_at, v.is_short, v.views, v.published_at, c.name, count(distinct ${WHO}) n from ${THEIRS} ${others} group by v.id order by n desc limit 5`,
      [...ids, since, midnight(now) - 7 * DAY, channelId],
    ),
  ]);
  const share = (type: string) => Number(formats.rows.find((r) => r.type === type)?.n ?? 0) / Math.max(1, Number(formats.rows[0]?.everyone));
  return {
    formats: { video: share("video"), short: share("short"), live: share("live") },
    channels: channels.rows.map((r) => ({ id: r.id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null), subscribers: Number(r.subscriber_count) })),
    videos: videos.rows.map((r) => ({
      id: r.id as string,
      title: r.title as string,
      thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
      short: Boolean(r.is_short),
      channel: r.name as string,
      views: Number(r.views),
      published: Number(r.published_at),
    })),
  };
}

export async function bellRates(channelId: string) {
  const { rows } = await run("select count(*) n, sum(s.notify = 'all') bell, sum(s.notify = 'all' and u.notify_subscriptions = 1) reached from subscriptions s join users u on u.id = s.user_id where s.channel_id = ?", [channelId]);
  const all = Number(rows[0].n);
  return all ? { bell: Number(rows[0].bell) / all, reached: Number(rows[0].reached) / all } : null;
}
