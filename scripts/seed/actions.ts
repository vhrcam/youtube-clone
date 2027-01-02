import { batch, run } from "../../lib/db";
import { rng } from "./random";

const DAY = 86_400_000;
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

async function save(list: { sql: string; args: (string | number)[] }[]) {
  for (let i = 0; i < list.length; i += 500) await batch(list.slice(i, i + 500));
  return list.length;
}
const element = (video: unknown, id: string, day: unknown, shown: number, clicked: number) =>
  shown + clicked ? [{ sql: "insert or ignore into element_stats (video_id, element_id, day, shown, clicked) values (?, ?, ?, ?, ?)", args: [video as string, id, midnight(Number(day) * DAY), shown, clicked] }] : [];

// What the made-up viewers clicked, who subscribed or left, and how many watched the sample streams live.
export async function seedActions() {
  const { rows: teased } = await run(
    `select c.video_id, j.value ->> 'id' id, vv.created_at / ${DAY} day, sum(vv.watch_seconds >= j.value ->> 'at') reached from info_cards c, json_each(c.cards) j join video_views vv on vv.video_id = c.video_id and vv.viewer = 'seed' group by 1, 2, 3`,
  );
  const opened = new Map<string, number>();
  const cards = teased.map((r) => {
    const random = rng(`card${r.id}${r.day}`);
    const shown = Number(r.reached);
    const clicked = Math.min(shown, Math.floor(shown * (0.01 + random() * 0.03) + random()));
    opened.set(`${r.video_id}${r.day}`, (opened.get(`${r.video_id}${r.day}`) ?? 0) + clicked);
    return { video: r.video_id as string, id: r.id as string, day: Number(r.day), shown, clicked, random };
  });
  const { rows: days } = await run(
    `select vv.video_id, v.channel_id, c.subscriber_count, vv.created_at / ${DAY} day, count(*) views, (select group_concat(p.product_id) from video_products p where p.video_id = v.id) products
     from video_views vv join videos v on v.id = vv.video_id join channels c on c.id = v.channel_id where vv.viewer = 'seed' group by 1, 4`,
  );
  const clicks = [
    ...cards.flatMap((c) => {
      const panel = opened.get(`${c.video}${c.day}`)!;
      return [...element(c.video, `teaser:${c.id}`, c.day, c.shown, c.clicked), ...element(c.video, `card:${c.id}`, c.day, panel, Math.round(panel * (0.2 + c.random() * 0.5)))];
    }),
    ...days.flatMap((d) => {
      const random = rng(`clicks${d.video_id}${d.day}`);
      const some = (part: number) => Math.floor(Number(d.views) * part * (0.5 + random()) + random());
      const products = ((d.products as string | null) ?? "").split(",").filter(Boolean);
      return [...element(d.video_id, "share:", d.day, 0, some(0.006)), ...products.flatMap((id, i) => element(d.video_id, `product:${id}`, d.day, 0, some(0.012 / (i + 1))))];
    }),
  ];

  const first = !(await run("select 1 from subscriber_days where day < ? limit 1", [midnight(Date.now() - 60 * DAY)])).rows.length;
  const { rows: real } = await run("select channel_id, created_at from subscriptions");
  const joined = [
    ...[...Map.groupBy(real, (s) => `${s.channel_id}|${midnight(Number(s.created_at))}`)].map(([id, list]) => ({
      sql: "insert or ignore into subscriber_days (channel_id, day, gained) values (?, ?, ?)",
      args: [...id.split("|"), list.length],
    })),
    ...days.flatMap((d) => {
      const random = rng(`subscribers${d.video_id}${d.day}`);
      const gained = Math.floor(Number(d.views) * (0.004 + random() * 0.014) + random());
      const lost = Math.floor(Number(d.views) * (0.001 + random() * 0.004) + random());
      if (Number(d.subscriber_count) < 1000 || gained + lost === 0) return [];
      return [
        {
          sql: "insert into subscriber_days (channel_id, day, page, gained, lost) values (?, ?, ?, ?, ?) on conflict (channel_id, day, page) do update set gained = gained + excluded.gained, lost = lost + excluded.lost",
          args: [d.channel_id as string, midnight(Number(d.day) * DAY), random() < 0.75 ? (d.video_id as string) : "", gained, lost],
        },
      ];
    }),
  ];

  const { rows: streams } = await run("select v.id, v.live_started_at, v.live_ended_at, c.subscriber_count from videos v join channels c on c.id = v.channel_id where v.live = 'ended' and v.peak_viewers = 0 and c.subscriber_count > 1000");
  const live = streams.flatMap((s) => {
    const random = rng(`live${s.id}`);
    const [from, to] = [Number(s.live_started_at), Number(s.live_ended_at)];
    const top = Math.round(Number(s.subscriber_count) ** 0.5 * (0.5 + random() * 0.6));
    const minutes = Math.max(2, Math.ceil((to - from) / 60_000));
    const counts = Array.from({ length: minutes }, (_, i) => Math.round(top * Math.min(1, 0.35 + (i / minutes) * 2.2, 0.55 + (1 - i / minutes) * 2) * (0.88 + random() * 0.12)));
    return [
      ...counts.map((n, i) => ({ sql: "insert or ignore into live_samples (video_id, at, viewers, messages) select ?1, ?2, ?3, count(*) from live_chat where video_id = ?1 and created_at > ?2 - 60000 and created_at <= ?2", args: [s.id as string, from + (i + 1) * 60_000, n] })),
      { sql: "update videos set peak_viewers = ? where id = ?", args: [Math.max(...counts), s.id as string] },
    ];
  });
  await run("update video_views set premium = 1 where premium = 0 and exists (select 1 from purchases p where p.user_id = video_views.user_id and p.kind = 'premium' and p.amount > 0 and p.created_at <= video_views.created_at)");
  console.log(`actions: ${await save(clicks)} days of clicks, ${first ? await save(joined) : 0} days of subscribers, ${await save(live)} minutes of live viewers`);
}
