import { WHO } from "../../lib/analytics";
import { batch, run } from "../../lib/db";
import { average, findMoments } from "../../lib/retention";
import { rng } from "./random";

const DAY = 86_400_000;
const MONTH = 30.5 * DAY;

// How many months of the year before each view its viewer had already watched the channel.
async function months() {
  const { rows } = await run(`select vv.id, vv.months, vv.created_at at, v.channel_id || ' ' || ${WHO} who from video_views vv join videos v on v.id = vv.video_id order by 4, 3`);
  const found: string[][] = [];
  for (let first = 0, i = 0; i < rows.length; i++) {
    if (rows[i].who !== rows[first].who) first = i;
    if (rows[i].months != null) continue;
    const start = Number(rows[i].at) - 28 * DAY;
    const seen = new Set<number>();
    for (let j = first; j < i && Number(rows[j].at) < start; j++) if (Number(rows[j].at) >= start - 365 * DAY) seen.add(Math.floor((start - Number(rows[j].at)) / MONTH));
    (found[seen.size] ??= []).push(rows[i].id as string);
  }
  for (const [n, ids] of found.entries()) if (ids) await run("update video_views set months = ? where id in (select value from json_each(?))", [n, JSON.stringify(ids)]);
}

function shape(counts: number[], random: () => number) {
  const base = counts.map((_, b) => (b ? average(counts, b, 1) : counts[0]) / counts[0]);
  const taken = findMoments(base).spikes.map((s) => [s.from - 3, s.to + 3]);
  const free = (length: number) => {
    for (let i = 0; i < 40; i++) {
      const from = Math.round(10 + random() * (78 - length));
      if (taken.every(([a, b]) => from > b || from + length < a)) return from;
    }
    return null;
  };
  const length = 7 + Math.floor(random() * 5);
  const flat = free(length + 6);
  if (flat != null) {
    taken.push([flat - 3, flat + length + 8]);
    const level = base[flat];
    for (let i = 1; i <= length + 10; i++) base[flat + i] = i <= length ? level : level + (base[flat + i] - level) * ((i - length) / 10);
  }
  const dip = random() < 0.7 ? free(7) : null;
  const depth = 0.14 + random() * 0.14;
  return base.map((n, b) => n * (dip == null ? 1 : 1 - depth * Math.exp(-(((b - dip - 3) / 1.5) ** 2) / 2)));
}

// Gives each sample video its own level of retention, with the same average as its views, and splits it by kind of viewer.
export async function seedRetention() {
  await months();
  const { rows } = await run(
    `select v.id, v.duration, v.is_short from videos v
     where exists (select 1 from retention r where r.video_id = v.id and r.bucket = 0 and r.count > 100) and not exists (select 1 from retention_by r where r.video_id = v.id and r.bucket = 0 and r.count > 100)`,
  );
  for (const v of rows) {
    const id = v.id as string;
    const random = rng(`retention${id}`);
    const level = v.is_short ? 0.88 + random() * 0.2 : 0.7 + random() * 0.6;
    await run("update video_views set watch_seconds = round(min(?, watch_seconds * ?), 1) where video_id = ? and viewer = 'seed'", [v.duration as number, level, id]);
    const [{ rows: parts }, { rows: sums }] = await Promise.all([
      run("select bucket, count from retention where video_id = ?", [id]),
      run("select count(*) views, avg(min(1, watch_seconds / ?)) part, avg(coalesce(subscribed, 0)) subscribed, avg(months > 5) regular, avg(months between 1 and 5) casual from video_views where video_id = ?", [v.duration as number, id]),
    ]);
    const counts = Array<number>(100).fill(0);
    for (const p of parts) counts[Number(p.bucket)] = Number(p.count);
    const base = shape(counts, random);
    const [views, part, subscribed, regular, casual] = ["views", "part", "subscribed", "regular", "casual"].map((key) => Number(sums[0][key]));
    let [low, high] = [0.2, 5];
    for (let i = 0; i < 30; i++) {
      const power = (low + high) / 2;
      if (average(base.map((n) => n ** power), 50, 50) > part) low = power;
      else high = power;
    }
    const line = base.map((n, b) => n ** low * (b ? 0.997 + random() * 0.006 : 1));
    const total = line.map((n) => Math.round(n * views));
    const group = (share: number, loyal: number) => total.map((n, b) => Math.min(n, Math.round(views * share * line[b] ** loyal)));
    const rest = (...lists: number[][]) => total.map((n, b) => Math.max(0, n - lists.reduce((sum, list) => sum + list[b], 0)));
    const [subs, old, some] = [group(subscribed, 0.8), group(regular, 0.65), group(casual, 0.85)];
    const started = total.map((n, b) => (b ? Math.max(0, n - total[b - 1]) + Math.round(n * (0.002 + random() * 0.006)) : n));
    await batch([
      {
        sql: `insert into retention (video_id, bucket, count, started) select ?, c.key, c.value, s.value from json_each(?) c join json_each(?) s on s.key = c.key where true
              on conflict (video_id, bucket) do update set count = excluded.count, started = excluded.started`,
        args: [id, JSON.stringify(total), JSON.stringify(started)],
      },
      ...Object.entries({ subscribed: subs, unsubscribed: rest(subs), regular: old, casual: some, fresh: rest(old, some), organic: total }).map(([name, list]) => ({
        sql: "insert or replace into retention_by (video_id, segment, bucket, count) select ?, ?, key, value from json_each(?)",
        args: [id, name, JSON.stringify(list)],
      })),
    ]);
  }
  console.log(`retention: ${rows.length} videos`);
}
