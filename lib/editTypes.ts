export type Range = [start: number, end: number];
export type Song = { track: string; start: number; from: number; length: number; mix: number };
export type Blur = {
  shape: "box" | "oval";
  track: boolean;
  box: [x: number, y: number, width: number, height: number];
  at: number;
  start: number;
  end: number;
};
export type Moves = [t: number, x: number, y: number][];
export type Change = { trim: Range; cuts: Range[] } | { blurs: Blur[] } | { songs: Song[] };
export type EditState = { status: "idle" | "processing" | "failed"; progress: number };

export const MAX_BLURS = 10;
export const MAX_SONGS = 10;
export const MIN_LENGTH = 1;

export const louder = (mix: number) => Math.min(1, 2 * mix);
export const lower = (mix: number) => Math.min(1, 2 * (1 - mix));

export function placeAt(moves: Moves, t: number): [x: number, y: number] {
  const next = moves.findIndex((m) => m[0] >= t);
  const [, x, y] = moves.at(next === -1 ? -1 : next)!;
  if (next < 1) return [x, y];
  const [t0, x0, y0] = moves[next - 1];
  const part = (t - t0) / (moves[next][0] - t0);
  return [x0 + (x - x0) * part, y0 + (y - y0) * part];
}
