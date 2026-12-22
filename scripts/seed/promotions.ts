import { MID_ROLL_SECONDS, type Goal } from "../../lib/adTypes";
import { placeBreaks } from "../../lib/adBreaks";
import { batch, run } from "../../lib/db";
import { newId } from "../../lib/ids";

type SeedPromotion = { video: string; goal: Goal; headline: string; text: string; url?: string; cta?: string; interests?: string[] };

const PROMOTIONS: SeedPromotion[] = [
  { video: "PkzECtjYeng", goal: "growth", headline: "Follow every Artemis launch", text: "Launch days, tests and splashdowns, explained in a few minutes." },
  { video: "fulHtnaYYTo", goal: "views", headline: "Land on Mars in 60 seconds", text: "Ride along with Perseverance, from parachute to touchdown." },
  { video: "XqyxR95qa8j", goal: "growth", headline: "Live music from small stages", text: "Real crowds, full sets and no studio polish. New shows every week." },
  { video: "c7GPfX5m3Iy", goal: "visits", headline: "Build your own voxel world, free", text: "Luanti is open source and runs on almost anything.", url: "https://www.luanti.org", cta: "Download" },
  { video: "rO-6BFf-n-g", goal: "views", headline: "Menswear, 1939 edition", text: "Bellboys, judges and tailcoats on one very formal runway." },
  { video: "ZuTqM8DHU0z", goal: "growth", headline: "Sports history, one reel at a time", text: "Globetrotters, cup finals and school matches from the newsreels." },
  { video: "wZw_7Zxd5lY", goal: "views", headline: "Meet the jet that won't go boom", text: "The X-59 team looks back on its very first flight." },
  { video: "x-9Vl0Yg4BU", goal: "growth", headline: "See Earth the way astronauts do", text: "Storms, city lights and sunrises filmed from the Space Station." },
  { video: "A513ft69PIF", goal: "growth", headline: "Your weekly space briefing", text: "The biggest stories from orbit in under three minutes." },
  { video: "nYsVeeK7GzI", goal: "views", headline: "How Webb sees the first galaxies", text: "The telescope explained in three minutes. No physics degree needed." },
  { video: "Aw7lXET9Pmk", goal: "visits", headline: "Films anyone can download and remix", text: "See how Blender's open movies are made.", url: "https://studio.blender.org", cta: "Learn more" },
  { video: "ROFMgl8ycCp", goal: "growth", headline: "What does a galaxy sound like?", text: "A podcast about the people who study space." },
  { video: "n-zQv9Dfaqg", goal: "views", headline: "A helicopter. On Mars.", text: "Thirty seconds of the first flights on another planet." },
  { video: "uoyIU36y2K8", goal: "growth", headline: "Big laughs, big bunny", text: "Open movies in under a minute." },
  { video: "us-S_rx7jm8", goal: "growth", headline: "The line that stopped the room", text: "Spoken word and live music, straight from the stage." },
  { video: "ETzUnn0v8hp", goal: "views", headline: "Can you find the way out?", text: "Pitch-black mazes, no map." },
];

const DAY = 86_400_000;
const BUDGET = 25_000;

export async function seedPromotions() {
  const now = Date.now();
  const { rows: videos } = await run("select v.id, v.channel_id, v.is_short, v.duration, c.user_id, c.partner from videos v join channels c on c.id = v.channel_id where v.status = 'ready'");
  const byId = new Map(videos.map((v) => [v.id as string, v]));
  for (const p of PROMOTIONS) {
    const v = byId.get(p.video);
    if (!v) continue;
    await run(
      `insert into promotions (id, user_id, channel_id, video_id, goal, headline, description, url, cta, interests, budget, starts_at, ends_at, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       on conflict (id) do update set headline = excluded.headline, description = excluded.description, ends_at = excluded.ends_at, status = 'active', settled = 0`,
      [`promo-${p.video}`, v.user_id, v.channel_id, p.video, p.goal, p.headline, p.text, p.url ?? null, p.cta ?? null, JSON.stringify(p.interests ?? []), BUDGET, now - 60 * DAY, now + 120 * DAY, now - 60 * DAY],
    );
  }

  const live = PROMOTIONS.filter((p) => byId.has(p.video)).map((p) => ({ id: `promo-${p.video}`, channel: byId.get(p.video)!.channel_id, short: Boolean(byId.get(p.video)!.is_short) }));
  const last = Number((await run("select max(shown_at) at from ad_serves where viewer = 'seed'")).rows[0]?.at ?? 0);
  const { rows: views } = await run("select video_id, created_at from video_views where viewer = 'seed' and created_at > ? order by created_at", [last]);
  const statements: { sql: string; args: (string | number | null)[] }[] = [];
  for (const w of views) {
    const host = byId.get(w.video_id as string);
    if (host?.partner !== "partner") continue;
    const short = Boolean(host.is_short);
    if (Math.random() > (short ? 0.12 : 0.45)) continue;
    const pool = live.filter((p) => p.short === short && p.channel !== host.channel_id);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) continue;
    const at = Number(w.created_at);
    const viewed = Math.random() < (short ? 0.45 : 0.32);
    const clicked = Math.random() < 0.025;
    const cost = viewed || clicked ? Math.round((short ? 6_000 + Math.random() * 12_000 : 20_000 + Math.random() * 45_000)) : 0;
    const seconds = viewed ? 30 : 5 + Math.random() * 12;
    statements.push({
      sql: `insert into ad_serves (id, promotion_id, slot, host_video_id, host_channel_id, viewer, shown_at, viewed_at, clicked_at, skipped_at, seconds, cost)
            values (?, ?, ?, ?, ?, 'seed', ?, ?, ?, ?, ?, ?)`,
      args: [
        newId(),
        pick.id,
        short ? "shorts" : Number(host.duration) >= MID_ROLL_SECONDS && Math.random() < 0.3 ? "mid" : "pre",
        host.id as string,
        host.channel_id as string,
        at,
        viewed ? at + 30_000 : null,
        clicked ? at + 8_000 : null,
        viewed ? null : at + seconds * 1000,
        seconds,
        cost,
      ],
    });
  }
  for (let i = 0; i < statements.length; i += 500) await batch(statements.slice(i, i + 500));
  await run("update promotions set spent = (select coalesce(sum(cost), 0) from ad_serves where promotion_id = promotions.id) where id like 'promo-%'");

  const { rows: long } = await run("select id from videos where status = 'ready' and is_short = 0 and duration >= ? and ad_breaks is null", [MID_ROLL_SECONDS]);
  for (const v of long) await placeBreaks(v.id as string);
  console.log(`${live.length} promotions, ${statements.length} new ad impressions, mid-rolls placed in ${long.length} videos`);
}
