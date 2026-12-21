import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { batch, run } from "../../lib/db";
import { saveImage } from "../../lib/media";
import { addMonths } from "../../lib/premium";
import { videoDir } from "../../lib/transcode";

type SeedLevel = { name: string; price: number; perks: string[] };

const LEVELS: Record<string, SeedLevel[]> = {
  orbitdaily: [
    { name: "Crew", price: 199, perks: ["Members-only posts", "Shout-out in the monthly recap"] },
    { name: "Flight Director", price: 499, perks: ["Early access to new videos", "Your name in the end credits"] },
  ],
  spacedesk: [
    { name: "Desk Regular", price: 99, perks: ["Members-only posts"] },
    { name: "Correspondent", price: 499, perks: ["Members-only videos", "Vote on the next explainer topic"] },
  ],
  deepfield: [
    { name: "Observer", price: 199, perks: ["Members-only posts", "Full-resolution wallpapers each month"] },
    { name: "Astronomer", price: 999, perks: ["Members-only videos", "Monthly Q&A live stream"] },
  ],
  openstage: [{ name: "Front Row", price: 299, perks: ["Members-only posts", "Setlist votes before each show"] }],
  openmovienight: [
    { name: "Popcorn Club", price: 199, perks: ["Members-only posts", "Pick the next movie night"] },
    { name: "Director's Cut", price: 599, perks: ["Members-only videos", "Behind-the-scenes breakdowns"] },
  ],
  matchdayarchive: [{ name: "Season Ticket", price: 299, perks: ["Members-only posts", "Request a match from the archive"] }],
  aboveearth: [{ name: "Orbiter", price: 199, perks: ["Members-only posts", "4K stills from every pass"] }],
  redplanetfiles: [
    { name: "Rover", price: 199, perks: ["Members-only posts"] },
    { name: "Mission Control", price: 499, perks: ["Members-only videos", "Early access to new videos"] },
  ],
  freeplay: [
    { name: "Player 2", price: 199, perks: ["Members-only posts", "Join the community server"] },
    { name: "Speedrunner", price: 499, perks: ["Members-only videos", "Play with the channel on stream"] },
  ],
  flightline: [{ name: "Ground Crew", price: 199, perks: ["Members-only posts", "Shout-out in the next video"] }],
  runwayarchive: [{ name: "Front Row", price: 299, perks: ["Members-only posts", "Pick the next collection from the archive"] }],
  planettalk: [
    { name: "Listener", price: 99, perks: ["Members-only posts"] },
    { name: "Producer", price: 499, perks: ["Ad-free episodes a day early", "Ask a question on the show"] },
  ],
};

const MEMBERS_ONLY: Record<string, string> = {
  "3O2FoyNgAtc": "deepfield-level-2",
  gtIYO4dwVSq: "spacedesk-level-2",
  U6uvUBuzz1m: "freeplay-level-2",
  cgkG14Wmqzk: "openmovienight-level-2",
};

const MEMBERS_POSTS = ["kAxvkehqWHeSQwNn_GYcTzcA", "FuUKVjmHJVs-C3m8Oc6vyEH-"];

const EMOJI: Record<string, string[]> = {
  orbitdaily: ["liftoff", "countdown", "orbit"],
  deepfield: ["webb", "nebula", "starfield"],
  openmovienight: ["bunny", "dragon", "popcorn"],
  freeplay: ["gg", "blocks", "speedrun"],
};

async function seedEmoji() {
  let made = 0;
  for (const [handle, names] of Object.entries(EMOJI)) {
    const { rows: c } = await run("select id, user_id from channels where handle = ?", [handle]);
    if (!c[0]) continue;
    const { rows: videos } = await run("select id from videos where channel_id = ? and is_short = 0 and status = 'ready' order by views desc limit ?", [c[0].id, names.length]);
    for (const [i, name] of names.entries()) {
      const video = videos[i % Math.max(1, videos.length)];
      if (!video) continue;
      const { rows: have } = await run("select 1 from channel_emoji where channel_id = ? and name = ?", [c[0].id, name]);
      if (have.length) continue;
      const frame = await readFile(path.join(videoDir(video.id as string), "thumbs", `auto${(i % 3) + 1}.jpg`)).catch(() => null);
      if (!frame) continue;
      const mask = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144"><circle cx="72" cy="72" r="72"/></svg>');
      const round = await sharp(frame).resize(144, 144, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
      const media = await saveImage(round, c[0].user_id as string, { width: 72, height: 72, alpha: true }, "seed/emoji");
      await run("insert into channel_emoji (id, channel_id, name, image_id, created_at) values (?, ?, ?, ?, ?)", [randomUUID(), c[0].id, name, media.id, Date.now()]);
      made++;
    }
  }
  return made;
}

const MONTHS_AGO = [0.2, 0.6, 1.4, 2.3, 4, 7.5, 13, 26, 40];

const unit = (key: string) => createHash("sha256").update(key).digest().readUInt32BE(0) / 2 ** 32;

export async function seedMemberships() {
  const now = Date.now();
  const { rows: channels } = await run(`select id, handle, name from channels where handle in (${Object.keys(LEVELS).map(() => "?").join(", ")})`, Object.keys(LEVELS));
  for (const c of channels) {
    const levels = LEVELS[c.handle as string];
    await batch([
      { sql: "update channels set memberships_on = 1, super_chat_on = 1, super_stickers_on = 1, super_thanks_on = 1 where id = ?", args: [c.id] },
      ...levels.map((l, i) => ({
        sql: "insert or ignore into membership_levels (id, channel_id, name, price, perks, position, created_at) values (?, ?, ?, ?, ?, ?, ?)",
        args: [`${c.handle}-level-${i + 1}`, c.id, l.name, l.price, JSON.stringify(l.perks), i, now - 400 * 86_400_000],
      })),
    ]);
  }
  const { rows: people } = await run("select u.id, c.id channel from users u left join channels c on c.user_id = u.id where u.email like '%@example.com' and u.email != 'tot@example.com' order by u.email");
  let made = 0;
  for (const p of people) {
    for (const c of channels) {
      if (c.id === p.channel || unit(`join${p.id}${c.id}`) > 0.42) continue;
      const levels = LEVELS[c.handle as string];
      const level = unit(`level${p.id}${c.id}`) < 0.7 ? 0 : levels.length - 1;
      const started = Math.round(now - MONTHS_AGO[Math.floor(unit(`since${p.id}${c.id}`) * MONTHS_AGO.length)] * 30.4 * 86_400_000);
      const charges: number[] = [];
      let at = started;
      while (at <= now) {
        charges.push(at);
        at = addMonths(at, 1);
      }
      const { rowsAffected } = await run("insert or ignore into memberships (user_id, channel_id, level_id, started_at, renews_at) values (?, ?, ?, ?, ?)", [
        p.id,
        c.id,
        `${c.handle}-level-${level + 1}`,
        started,
        at,
      ]);
      if (!rowsAffected) continue;
      made++;
      await batch(
        charges.map((when, i) => ({
          sql: "insert into purchases (id, user_id, kind, item, amount, currency, channel_id, created_at) values (?, ?, 'membership', ?, ?, 'USD', ?, ?)",
          args: [`seed-${p.id}-${c.id}-${i}`, p.id, `${c.name} membership: ${levels[level].name}`, levels[level].price, c.id, when],
        })),
      );
    }
  }
  for (const [video, level] of Object.entries(MEMBERS_ONLY))
    await run("update videos set visibility = 'members', member_levels = ? where id = ? and visibility = 'public'", [JSON.stringify([level]), video]);
  for (const post of MEMBERS_POSTS) await run("update posts set members_only = 1 where id = ?", [post]);
  await run("update users set allow_gifts = 1 where email like '%@example.com' and email != 'tot@example.com'");
  const emoji = await seedEmoji();
  console.log(`memberships: ${channels.length} channels, ${made} new members, ${emoji} new emoji`);
}
