import { createHash } from "node:crypto";
import { batch, run } from "../../lib/db";

const QUERIES = [
  "artemis ii launch",
  "james webb telescope",
  "mars rover landing",
  "perseverance rover",
  "ingenuity helicopter",
  "space station crew",
  "rocket launch slow motion",
  "big buck bunny",
  "blender open movie",
  "sintel",
  "earth from space",
  "night sky december",
  "minetest",
  "luanti",
  "cosmos laundromat",
  "nebula 4k",
  "x-59 quiet supersonic",
  "space news this week",
  "gravity assist podcast",
  "speedrun maze",
  "caminandes",
  "vehicle assembly building",
  "moon landing",
  "black hole explained",
  "timelapse earth night",
  "vintage runway show",
  "classic football match",
  "live music session",
  "royalty free music",
  "how to edit video",
  "lunar gateway",
  "solar eclipse 2027",
  "free open world games",
  "4k nature relaxing",
];

const unit = (key: string) => createHash("sha256").update(key).digest().readUInt32BE(0) / 2 ** 32;

export async function seedSearches() {
  const { rows: have } = await run("select count(*) n from search_history h join users u on u.id = h.user_id where u.email like '%@example.com' and u.email != 'tot@example.com'");
  if (Number(have[0].n) > 50) return console.log("searches: already seeded");
  const { rows: people } = await run("select id from users where email like '%@example.com' and email != 'tot@example.com' order by email");
  const now = Date.now();
  const statements = people.flatMap((p) => {
    const count = 8 + Math.floor(unit(`n${p.id}`) * 14);
    return Array.from({ length: count }, (_, i) => {
      const pick = Math.floor(unit(`q${p.id}${i}`) ** 2.2 * QUERIES.length);
      return {
        sql: "insert or ignore into search_history (user_id, query, searched_at) values (?, ?, ?)",
        args: [p.id as string, QUERIES[pick], Math.round(now - unit(`t${p.id}${i}`) * 50 * 86_400_000)],
      };
    });
  });
  await batch(statements);
  console.log(`searches: ${statements.length} for ${people.length} people`);
}
