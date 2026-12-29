import "server-only";
import { connection } from "next/server";
import { run } from "./db";
import { visitor } from "./visitor";

export type Playable = { id: string; title: string; genre: string; how: string; description: string; published: number; color: string; plays: number };

const GAMES: Omit<Playable, "plays">[] = [
  {
    id: "golden-crust",
    title: "Golden Crust",
    genre: "Casual",
    how: "Tap a loaf when it turns golden and starts to steam, or press 1, 2 or 3. Three spoiled loaves end your shift.",
    description: "Run a small bakery with up to three ovens. Every loaf bakes at its own speed, so watch the color and take each one out at the right moment.",
    published: Date.UTC(2026, 11, 28, 12),
    color: "#7a3b1c",
  },
  {
    id: "lantern-tide",
    title: "Lantern Tide",
    genre: "Arcade",
    how: "Hold to raise the tide and let go to lower it. Steer the lantern boat between the rocks.",
    description: "You don't steer the boat, you move the sea. Raise and lower the tide to carry a little lantern boat between the rocks, and pick up fireflies on the way.",
    published: Date.UTC(2026, 11, 28, 11),
    color: "#1c3268",
  },
  {
    id: "level-best",
    title: "Level Best",
    genre: "Puzzle",
    how: "Place crates until the bubble sits between the lines. Three or more balanced crates ship. The farther out a crate is, the harder it pulls.",
    description: "Balance crates of different weights on one long beam. Get it level to ship the whole load, and don't let it tip over.",
    published: Date.UTC(2026, 11, 28, 10),
    color: "#24606b",
  },
];

export const isPlayable = (id: string) => GAMES.some((g) => g.id === id);

export async function playables(): Promise<Playable[]> {
  const { rows } = await run("select game, sum(plays) plays from playable_plays group by game");
  const plays = new Map(rows.map((r) => [r.game, Number(r.plays)]));
  return GAMES.map((g) => ({ ...g, plays: plays.get(g.id) ?? 0 }));
}

export async function bestScore(game: string) {
  await connection();
  const { owner } = await visitor();
  const { rows } = await run("select best from playable_plays where viewer = ? and game = ?", [owner, game]);
  return Number(rows[0]?.best ?? 0);
}

export async function savePlay(game: string, play: { plays?: number; best?: number }) {
  const { me, owner } = await visitor();
  if (!owner || !isPlayable(game)) return;
  await run(
    `insert into playable_plays (viewer, user_id, game, plays, best, played_at) values (?, ?, ?, ?, ?, ?)
     on conflict (viewer, game) do update set plays = plays + excluded.plays, best = max(best, excluded.best), played_at = excluded.played_at`,
    [owner, me?.id ?? null, game, play.plays ?? 0, play.best ?? 0, Date.now()],
  );
}

export async function forgetBest(game: string) {
  const { owner } = await visitor();
  await run("update playable_plays set best = 0 where viewer = ? and game = ?", [owner, game]);
}
