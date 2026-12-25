import { batch, run } from "../../lib/db";
import { newId } from "../../lib/ids";
import { VIDEOS } from "./catalog";
import { rng } from "./random";

const SOURCES_LONG: [string, number][] = [["browse", 0.38], ["suggested", 0.3], ["search", 0.16], ["channel", 0.08], ["playlist", 0.05], ["direct", 0.03]];
const SOURCES_SHORT: [string, number][] = [["shorts", 0.82], ["browse", 0.08], ["channel", 0.05], ["search", 0.03], ["direct", 0.02]];

export async function seedAnalytics(seeded: Set<string>) {
  const DAY = 86_400_000;
  const now = Date.now();
  let made = 0;
  for (const v of VIDEOS) {
    if (!seeded.has(v.id)) continue;
    const { rows } = await run("select duration, published_at, (select max(created_at) from video_views where video_id = videos.id and viewer = 'seed') last from videos where id = ?", [v.id]);
    const last = rows[0].last == null ? null : Number(rows[0].last);
    const duration = Number(rows[0].duration) || 60;
    const random = rng(v.id);
    const short = Boolean(v.short);
    const published = Number(rows[0].published_at);
    const perDay = Math.max(2, Math.min(70, Math.round(Math.log10(v.views + 10) ** 2.2)));
    const keep = (x: number) => (short ? 0.95 - 0.25 * x : Math.max(0.18, 0.78 * Math.exp(-1.6 * x) + 0.12 - 0.1 * x));
    const statements: { sql: string; args: (string | number | null)[] }[] = [];
    let total = 0;
    for (let d = 59; d >= 0; d--) {
      const dayStart = Math.floor((now - d * DAY) / DAY) * DAY;
      const from = Math.max(dayStart, published, last ?? 0);
      const length = Math.min(dayStart + DAY, now) - from;
      if (length <= 0) continue;
      const age = Math.max(0, (dayStart - published) / DAY);
      const boost = age < 7 ? 3 - age * 0.3 : 1;
      const weekly = 1 + 0.25 * Math.sin((dayStart / DAY) * ((2 * Math.PI) / 7));
      const count = Math.round(perDay * boost * weekly * (0.7 + random() * 0.6) * (length / DAY));
      const sources = short ? SOURCES_SHORT : SOURCES_LONG;
      for (let i = 0; i < count; i++) {
        let pick = random();
        const source = sources.find(([, w]) => (pick -= w) < 0)?.[0] ?? "direct";
        const watched = Math.min(1, keep(random()) * (0.6 + random() * 0.8));
        const at = from + Math.floor(random() * length);
        statements.push({
          sql: "insert into video_views (id, video_id, user_id, viewer, source, watch_seconds, created_at) values (?, ?, null, 'seed', ?, ?, ?)",
          args: [newId(), v.id, source, Math.round(duration * watched * 10) / 10, at],
        });
        total++;
      }
    }
    for (let i = 0; i < statements.length; i += 500) await batch(statements.slice(i, i + 500));
    made += total;
    total = Number((await run("select count(*) n from video_views where video_id = ? and viewer = 'seed'", [v.id])).rows[0].n);
    if (!total) continue;
    const shape = rng(`replay${v.id}`);
    const bumps = short ? [] : Array.from({ length: 1 + Math.floor(shape() * 3) }, () => ({ at: 0.08 + shape() * 0.84, size: 0.2 + shape() * 0.4, width: 0.012 + shape() * 0.02 }));
    const replay = (x: number) => 1 + bumps.reduce((s, p) => s + p.size * Math.exp(-(((x - p.at) / p.width) ** 2) / 2), 0);
    const buckets = Array.from({ length: 100 }, (_, b) => ({
      sql: "insert into retention (video_id, bucket, count) values (?, ?, ?) on conflict (video_id, bucket) do update set count = excluded.count",
      args: [v.id, b, Math.round(total * keep(b / 100) * replay(b / 100) * (0.97 + random() * 0.06) * (b === 0 ? 1 / keep(0) : 1))] as (string | number)[],
    }));
    await batch(buckets);
  }
  const people = await run("select s.user_id, s.channel_id from subscriptions s join users u on u.id = s.user_id where u.email != 'tot@example.com' and s.created_at > ?", [Date.now() - 86_400_000]);
  for (const r of people.rows) {
    const random = rng(`${r.user_id}${r.channel_id}`);
    await run("update subscriptions set created_at = ? where user_id = ? and channel_id = ?", [Date.now() - Math.floor(random() * 90 * 86_400_000), r.user_id, r.channel_id]);
  }
  await run(
    `update video_views set list_id = (select pi.playlist_id from playlist_items pi join playlists p on p.id = pi.playlist_id
       where pi.video_id = video_views.video_id and p.visibility = 'public' order by pi.playlist_id limit 1)
     where viewer = 'seed' and source = 'playlist' and list_id is null`,
  );
  console.log(`analytics: ${made} seeded views`);
}
