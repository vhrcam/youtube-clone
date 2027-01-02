import { run } from "../../lib/db";
import { rng } from "./random";

export type Weights = Record<string, number>;

const COUNTRIES: Weights = {
  US: 34, IN: 11, GB: 7, BR: 5.5, CA: 5, DE: 4.6, MX: 3.4, JP: 3.2, AU: 3, FR: 3, PH: 2.8, ID: 2.6, ES: 2, IT: 1.9, PL: 1.7, NL: 1.6, KR: 1.4, TR: 1.3, AR: 1.2, SE: 1.1, ZA: 1, TH: 0.9, NO: 0.6, NZ: 0.6, IE: 0.6, PT: 0.6,
};
const DEVICES: Weights = { "Mobile phone": 49, Computer: 23, TV: 19, Tablet: 7, "Game console": 2 };
const SHORT_DEVICES: Weights = { "Mobile phone": 88, Computer: 5, TV: 2, Tablet: 5 };
const SYSTEMS: Record<string, Weights> = {
  "Mobile phone": { Android: 61, iOS: 39 },
  Computer: { Windows: 68, Macintosh: 24, ChromeOS: 5, Linux: 3 },
  TV: { "Smart TV": 46, Android: 25, Chromecast: 18, iOS: 11 },
  Tablet: { iOS: 62, Android: 38 },
  "Game console": { PlayStation: 63, Xbox: 37 },
};
const AGES: Weights = { "under 18": 3, "18-24": 17, "25-34": 29, "35-44": 21, "45-54": 14, "55-64": 10, "65+": 6 };
const TILT: Record<string, { male: number; young: number }> = {
  freeplay: { male: 0.84, young: 2.6 },
  runwayarchive: { male: 0.24, young: 1.2 },
  openstage: { male: 0.52, young: 1.1 },
  openmovienight: { male: 0.6, young: 1.7 },
  matchdayarchive: { male: 0.86, young: 0.7 },
  flightline: { male: 0.88, young: 0.6 },
};

const vary = (weights: Weights, random: () => number) => Object.fromEntries(Object.entries(weights).map(([k, w]) => [k, w * (0.65 + random() * 0.7)]));

export function pick(weights: Weights) {
  const entries = Object.entries(weights);
  let left = entries.reduce((sum, [, w]) => sum + w, 0);
  const cases = entries.slice(0, -1).map(([value, w]) => {
    const chance = Math.round((w / left) * 1_000_000);
    left -= w;
    return `when abs(random()) % 1000000 < ${chance} then '${value}'`;
  });
  return `case ${cases.join(" ")} else '${entries.at(-1)![0]}' end`;
}

const RATES = "case vv.source when 'search' then 0.094 when 'channel' then 0.13 when 'playlist' then 0.11 when 'suggested' then 0.057 else 0.048 end";
const MIDNIGHT = "cast(strftime('%s', date(vv.created_at / 1000, 'unixepoch', 'localtime'), 'utc') as integer) * 1000";

export async function seedViewers() {
  const { rows: channels } = await run(
    `select c.id, c.handle from channels c where exists (select 1 from video_views vv join videos v on v.id = vv.video_id where v.channel_id = c.id and vv.viewer = 'seed' and vv.device is null)`,
  );
  let filled = 0;
  for (const c of channels) {
    const random = rng(`viewers${c.id}`);
    const { male, young } = TILT[c.handle as string] ?? { male: 0.62 + random() * 0.12, young: 1 };
    const ages = vary(AGES, random);
    for (const band of ["under 18", "18-24"]) ages[band] *= young;
    const countries = pick(vary(COUNTRIES, random));
    const subscribed = Math.round((0.22 + random() * 0.2) * 100);
    for (const [short, devices] of [[0, DEVICES], [1, SHORT_DEVICES]] as const) {
      const { rowsAffected } = await run(
        `update video_views set country = ${countries}, device = ${pick(vary(devices, random))}, age = ${pick(ages)},
           gender = ${pick({ male: male * 98, female: (1 - male) * 98, unknown: 2 })},
           subscribed = abs(random()) % 100 < case source when 'channel' then ${subscribed + 30} when 'search' then ${subscribed - 14} else ${subscribed} end
         where viewer = 'seed' and device is null and video_id in (select id from videos where channel_id = ? and is_short = ?)`,
        [c.id, short],
      );
      filled += rowsAffected;
    }
  }
  const systems = Object.entries(SYSTEMS).map(([device, weights]) => `when '${device}' then ${pick(weights)}`);
  await run(`update video_views set os = case device ${systems.join(" ")} end where viewer = 'seed' and os is null and device is not null`);
  const { rowsAffected } = await run(
    `insert or ignore into impressions (video_id, day, source, count, first_at)
     select video_id, midnight, source, cast(n / (rate * (0.75 + (abs(random()) % 50) / 100.0)) as integer), midnight
     from (select vv.video_id, ${MIDNIGHT} midnight, vv.source, count(*) n, ${RATES} rate
           from video_views vv where vv.viewer = 'seed' and vv.source in ('browse', 'search', 'suggested', 'channel', 'playlist') group by 1, 2, 3)`,
  );
  console.log(`viewers: ${filled} views described, ${rowsAffected} days of impressions`);
}
