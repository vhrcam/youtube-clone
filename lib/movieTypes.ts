export type MovieRight = "rent" | "buy";
export type Movie = { year: number; rating: string; genre: string; rent: number | null; buy: number | null; trailer: string | null };
export type Owned = { kind: MovieRight; started: boolean; until: number | null };

export const START_DAYS = 30;
export const FINISH_HOURS = 48;

export const fromPrice = (m: Pick<Movie, "rent" | "buy">) => m.rent ?? m.buy;

export function timeLeft(until: number, now: number) {
  const hours = Math.max(1, Math.ceil((until - now) / 3_600_000));
  if (hours > FINISH_HOURS) return `${Math.ceil(hours / 24)} days left`;
  return `${hours} hour${hours === 1 ? "" : "s"} left`;
}
