export type Range = [start: number, end: number];
export type Song = { track: string; start: number; from: number; length: number; mix: number };
export type Blur = {
  face?: number;
  shape: "box" | "oval";
  track: boolean;
  box: [x: number, y: number, width: number, height: number];
  at: number;
  start: number;
  end: number;
};
export type Moves = [t: number, x: number, y: number][];
export type Face = Pick<Blur, "box" | "at" | "start" | "end"> & { image: string; moves: Moves };
export type Change = { trim: Range; cuts: Range[] } | { blurs: Blur[] } | { songs: Song[]; mute?: Range };
export type Fix = { tool: "trim" | "audio" | "mute"; range: Range; title: string };
export type EditState = { status: "idle" | "processing" | "failed"; progress: number };

export const MAX_BLURS = 50;
export const MAX_SONGS = 10;
export const MIN_LENGTH = 1;

export const louder = (mix: number) => Math.min(1, 2 * mix);
export const lower = (mix: number) => Math.min(1, 2 * (1 - mix));

function placeAt(moves: Moves, t: number): [x: number, y: number] {
  const next = moves.findIndex((m) => m[0] >= t);
  const [, x, y] = moves.at(next === -1 ? -1 : next)!;
  if (next < 1) return [x, y];
  const [t0, x0, y0] = moves[next - 1];
  const part = (t - t0) / (moves[next][0] - t0);
  return [x0 + (x - x0) * part, y0 + (y - y0) * part];
}

export function blurAt({ box, at }: Blur, moves: Moves | null | undefined, t: number): [x: number, y: number] {
  if (!moves?.length) return [box[0], box[1]];
  const [[x, y], [x0, y0]] = [placeAt(moves, t), placeAt(moves, at)];
  return [box[0] + x - x0, box[1] + y - y0];
}
