import "server-only";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Blur, Moves } from "./editTypes";
import { videoDir } from "./media";
import { FFMPEG } from "./transcode";

const FPS = 10;
const SIDE = 320;
const CHUNK = 20;
const GRID = 24;
const REACH = 20;
const LOST = 0.45;

export type Size = { width: number; height: number };
type Box = Pick<Blur, "box" | "at" | "start" | "end">;

const g = globalThis as typeof globalThis & { __ytMoves?: Map<string, Promise<Moves>> };

export async function smallStream(id: string, side = 240) {
  const hls = path.join(videoDir(id), "hls");
  const master = await readFile(path.join(hls, "master.m3u8"), "utf8");
  const streams = [...master.matchAll(/RESOLUTION=(\d+)x(\d+).*\n(.+)/g)].map(([, w, h, uri]) => ({ side: Math.min(Number(w), Number(h)), file: path.join(hls, uri) }));
  return (streams.filter((s) => s.side >= side).at(-1) ?? streams[0]).file;
}

export function smallSize(ratio: number, side = SIDE): Size {
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return ratio >= 1 ? { width: side, height: even(side / ratio) } : { width: even(side * ratio), height: side };
}

export function grayFrames(file: string, { width, height }: Size, from: number, seconds: number, fps: number, onFrame: (pixels: Buffer) => void) {
  const size = width * height;
  return new Promise<void>((resolve, reject) => {
    const args = ["-v", "error", "-seek_timestamp", "1", "-ss", String(from), "-t", String(seconds), "-i", file, "-an", "-vf", `fps=${fps}:start_time=0:round=up,scale=${width}:${height}:flags=area,format=gray`, "-f", "rawvideo", "pipe:1"];
    const child = spawn(FFMPEG, args, { stdio: ["ignore", "pipe", "ignore"] });
    let rest: Buffer = Buffer.alloc(0);
    child.stdout.on("data", (chunk: Buffer) => {
      const data = rest.length ? Buffer.concat([rest, chunk]) : chunk;
      let i = 0;
      for (; i + size <= data.length; i += size) onFrame(data.subarray(i, i + size));
      rest = data.subarray(i);
    });
    child.on("error", reject);
    child.on("close", () => resolve());
  });
}

export function follower(size: Size, first: Buffer, left: number, top: number, w: number, h: number) {
  const [cols, rows] = [Math.min(GRID, w), Math.min(GRID, h)];
  const inner = (i: number, n: number, length: number) => Math.floor((0.1 + (0.8 * (i + 0.5)) / n) * length);
  const points = Int32Array.from({ length: cols * rows }, (_, i) => inner(Math.floor(i / cols), rows, h) * size.width + inner(i % cols, cols, w));
  const model = Float32Array.from(points, (p) => first[top * size.width + left + p]);
  let [x, y, vx, vy] = [left, top, 0, 0];

  const score = (pixels: Buffer, px: number, py: number) => {
    const at = py * size.width + px;
    let [sum, squares, both, own, ownSquares] = [0, 0, 0, 0, 0];
    for (let i = 0; i < points.length; i++) {
      const v = pixels[at + points[i]];
      const m = model[i];
      sum += v;
      squares += v * v;
      both += v * m;
      own += m;
      ownSquares += m * m;
    }
    const n = points.length;
    const spread = (squares - (sum * sum) / n) * (ownSquares - (own * own) / n);
    return spread > 1 ? (both - (sum * own) / n) / Math.sqrt(spread) : -1;
  };

  return (pixels: Buffer): [x: number, y: number, score: number] => {
    const keepX = (n: number) => Math.min(size.width - w, Math.max(0, Math.round(n)));
    const keepY = (n: number) => Math.min(size.height - h, Math.max(0, Math.round(n)));
    let best = { x, y, score: score(pixels, x, y) };
    const look = (cx: number, cy: number, reach: number, step: number) => {
      for (let dy = -reach; dy <= reach; dy += step)
        for (let dx = -reach; dx <= reach; dx += step) {
          const [px, py] = [keepX(cx + dx), keepY(cy + dy)];
          const found = score(pixels, px, py);
          if (found > best.score) best = { x: px, y: py, score: found };
        }
    };
    look(x + vx, y + vy, REACH, 2);
    look(best.x, best.y, 1, 1);
    if (best.score < LOST) {
      [vx, vy] = [0, 0];
      return [x, y, best.score];
    }
    const peak = (before: number, after: number) => {
      const bend = before - 2 * best.score + after;
      return bend < 0 ? Math.max(-0.5, Math.min(0.5, (before - after) / (2 * bend))) : 0;
    };
    const side = (px: number, py: number) => (px === keepX(px) && py === keepY(py) ? score(pixels, px, py) : best.score);
    const [fx, fy] = [peak(side(best.x - 1, best.y), side(best.x + 1, best.y)), peak(side(best.x, best.y - 1), side(best.x, best.y + 1))];
    [vx, vy] = [best.x - x, best.y - y];
    [x, y] = [best.x, best.y];
    const at = y * size.width + x;
    for (let i = 0; i < points.length; i++) model[i] = model[i] * 0.9 + pixels[at + points[i]] * 0.1;
    return [x + fx, y + fy, best.score];
  };
}

async function follow(file: string, ratio: number, { box, at, start, end }: Box): Promise<Moves> {
  const size = smallSize(ratio);
  const fit = (n: number, max: number) => Math.min(max, Math.max(8, Math.round(n * max)));
  const [w, h] = [fit(box[2], size.width), fit(box[3], size.height)];
  const [left, top] = [Math.min(size.width - w, Math.round(box[0] * size.width)), Math.min(size.height - h, Math.round(box[1] * size.height))];
  const place = (t: number, [x, y]: ReturnType<ReturnType<typeof follower>>): Moves[number] => [t, box[0] + (x - left) / size.width, box[1] + (y - top) / size.height];
  const moves: Moves = [];

  let first: Buffer | null = null;
  let step: ReturnType<typeof follower>;
  let n = 0;
  await grayFrames(file, size, at, Math.max(end - at, 1 / FPS), FPS, (pixels) => {
    if (!first) {
      first = Buffer.from(pixels);
      step = follower(size, first, left, top, w, h);
      moves.push([at, box[0], box[1]]);
    } else moves.push(place(at + n / FPS, step(pixels)));
    n++;
  });
  if (!first) return [[start, box[0], box[1]]];

  const back = follower(size, first, left, top, w, h);
  for (let to = at; to > start; to -= CHUNK) {
    const from = Math.max(start, to - CHUNK);
    const list: Buffer[] = [];
    await grayFrames(file, size, from, to - from, FPS, (pixels) => list.push(Buffer.from(pixels)));
    for (let i = list.length - 1; i >= 0; i--) if (from + i / FPS < to) moves.unshift(place(from + i / FPS, back(list[i])));
  }

  const round = (v: number) => Math.round(v * 10_000) / 10_000;
  return moves
    .map(([t, x, y], i): Moves[number] => {
      const [a, b] = [moves[Math.max(0, i - 1)], moves[Math.min(moves.length - 1, i + 1)]];
      return [round(t), round((a[1] + 2 * x + b[1]) / 4), round((a[2] + 2 * y + b[2]) / 4)];
    })
    .filter(([t], i, all) => (t >= start - 1 / FPS && t <= end + 1 / FPS) || all.length === 1);
}

export async function trackBox(id: string, ratio: number, { box, at, start, end }: Box) {
  const file = await smallStream(id);
  const cache = (g.__ytMoves ??= new Map());
  const key = JSON.stringify([file, box, at, start, end]);
  const known = cache.get(key);
  if (known) return known;
  if (cache.size >= 50) cache.clear();
  const moves = follow(file, ratio, { box, at, start, end });
  cache.set(key, moves);
  moves.catch(() => cache.delete(key));
  return moves;
}
