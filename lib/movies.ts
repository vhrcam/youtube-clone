import "server-only";
import { channelsOf } from "./access";
import { run } from "./db";
import { FINISH_HOURS, type Movie, type MovieRight, type Owned, START_DAYS } from "./movieTypes";
import { CARD_COLUMNS, LISTED, progressColumn, toCard, type VideoCard } from "./videos";

export type MovieCard = VideoCard & { movie: Movie; owned: Owned | null };

const DAY = 86_400_000;
const HOUR = 3_600_000;
const COLUMNS = "m.year, m.rating, m.genre, m.rent, m.buy, m.trailer_id";
const RIGHT = "r.kind right_kind, r.bought_at, r.started_at";

function toMovie(r: Record<string, unknown>): Movie {
  return {
    year: Number(r.year),
    rating: r.rating as string,
    genre: r.genre as string,
    rent: r.rent == null ? null : Number(r.rent),
    buy: r.buy == null ? null : Number(r.buy),
    trailer: (r.trailer_id as string | null) ?? null,
  };
}

function toOwned(r: Record<string, unknown>, now: number): Owned | null {
  if (r.right_kind === "buy") return { kind: "buy", started: true, until: null };
  if (r.right_kind !== "rent") return null;
  const until = Math.min(Number(r.bought_at) + START_DAYS * DAY, r.started_at == null ? Infinity : Number(r.started_at) + FINISH_HOURS * HOUR);
  const started = r.started_at != null;
  const ends = started ? Number(r.started_at) + FINISH_HOURS * HOUR : until;
  return ends > now ? { kind: "rent", started, until: ends } : null;
}

export async function movieFor(videoId: string, userId: string | null | undefined): Promise<{ movie: Movie; owned: Owned | null } | null> {
  const { rows } = await run(`select ${COLUMNS}, ${RIGHT} from movies m left join movie_rights r on r.video_id = m.video_id and r.user_id = ? where m.video_id = ?`, [userId ?? "", videoId]);
  return rows[0] ? { movie: toMovie(rows[0]), owned: toOwned(rows[0], Date.now()) } : null;
}

export async function mayPlayMovie(videoId: string, userId: string | null | undefined, channelId: string) {
  const m = await movieFor(videoId, userId);
  if (!m || (m.movie.rent == null && m.movie.buy == null)) return true;
  return Boolean(m.owned?.started) || (await channelsOf(userId)).has(channelId);
}

export async function movies(viewerId: string | null, which: "sale" | "free" | "owned", limit = 24): Promise<MovieCard[]> {
  const where = { sale: "(m.rent is not null or m.buy is not null)", free: "m.rent is null and m.buy is null", owned: "r.kind is not null" }[which];
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, ${COLUMNS}, ${RIGHT}
     from movies m join videos v on v.id = m.video_id join channels c on c.id = v.channel_id
     left join movie_rights r on r.video_id = m.video_id and r.user_id = ?
     where ${where} and ${LISTED} order by ${which === "owned" ? "r.bought_at desc" : "v.published_at desc"} limit ?`,
    [viewerId ?? "", limit],
  );
  const now = Date.now();
  return rows.map((r) => ({ ...toCard(r), movie: toMovie(r), owned: toOwned(r, now) })).filter((m) => which !== "owned" || m.owned);
}

export type MoviePurchase = { id: string; videoId: string; title: string; thumbnail: string; kind: MovieRight; amount: number; at: number; owned: Owned | null };

export async function moviePurchases(userId: string): Promise<MoviePurchase[]> {
  const { rows } = await run(
    `select p.id purchase_id, p.kind purchase_kind, p.amount, p.created_at paid_at, v.id video_id, v.title, v.updated_at, r.kind right_kind, r.bought_at, r.started_at
     from purchases p join videos v on v.id = p.video_id left join movie_rights r on r.user_id = p.user_id and r.video_id = p.video_id
     where p.user_id = ? and p.kind in ('movie_rent', 'movie_buy') order by p.created_at desc`,
    [userId],
  );
  const now = Date.now();
  return rows.map((r) => ({
    id: r.purchase_id as string,
    videoId: r.video_id as string,
    title: r.title as string,
    thumbnail: `/vi/${r.video_id}/mqdefault.jpg?v=${r.updated_at}`,
    kind: r.purchase_kind === "movie_buy" ? "buy" : "rent",
    amount: Number(r.amount),
    at: Number(r.paid_at),
    owned: Number(r.bought_at) === Number(r.paid_at) ? toOwned(r, now) : null,
  }));
}
