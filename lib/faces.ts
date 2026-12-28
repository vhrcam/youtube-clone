import "server-only";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { type Face, MAX_BLURS, type Moves } from "./editTypes";
import { videoDir } from "./media";
import { follower, grayFrames, type Size, smallSize, smallStream } from "./tracking";
import { exec, FFMPEG } from "./transcode";

type Found = { x: number; y: number; size: number; score: number };
type Seen = Found & { n: number };
type Track = { seen: Seen[]; follow: ReturnType<typeof follower> };

const FPS = 5;
const WIDTH = 480;
const HOLD = 3 * FPS;
const ALIKE = 0.6;
const CUT = 30;
const COVER = 1.35;

const g = globalThis as typeof globalThis & { __ytFaces?: Map<string, { progress: number; faces?: Face[] }> };

// The pico detector (lib/facefinder) is a list of small trees that compare the brightness of two pixels at a time.
async function loadFinder({ width, height }: Size) {
  const bytes = await readFile(path.join(process.cwd(), "lib", "facefinder", "cascade"));
  const [depth, trees] = [bytes.readInt32LE(8), bytes.readInt32LE(12)];
  const leaves = 2 ** depth;
  const tests = new Int8Array(trees * leaves * 4);
  const scores = new Float32Array(trees * leaves);
  const limits = new Float32Array(trees);
  let at = 16;
  for (let t = 0; t < trees; t++) {
    tests.set(new Int8Array(bytes.buffer, bytes.byteOffset + at, 4 * leaves - 4), 4 * (t * leaves + 1));
    at += 4 * leaves - 4;
    for (let i = 0; i < leaves; i++, at += 4) scores[t * leaves + i] = bytes.readFloatLE(at);
    limits[t] = bytes.readFloatLE(at);
    at += 4;
  }

  const score = (pixels: Buffer, y: number, x: number, size: number) => {
    const pixel = (test: number) => pixels[((256 * y + tests[test] * size) >> 8) * width + ((256 * x + tests[test + 1] * size) >> 8)];
    let sum = 0;
    for (let t = 0; t < trees; t++) {
      let leaf = 1;
      for (let d = 0; d < depth; d++) {
        const test = 4 * (t * leaves + leaf);
        leaf = 2 * leaf + (pixel(test) <= pixel(test + 2) ? 1 : 0);
      }
      sum += scores[t * leaves + leaf - leaves];
      if (sum <= limits[t]) return 0;
    }
    return sum - limits[trees - 1];
  };

  return (pixels: Buffer) => {
    const hits: Found[] = [];
    for (let size = Math.round(width * 0.045); size < Math.min(width, height); size = Math.round(size * 1.1)) {
      const [step, edge] = [Math.max(1, Math.floor(size / 10)), Math.floor(size / 2) + 1];
      for (let y = edge; y <= height - edge; y += step)
        for (let x = edge; x <= width - edge; x += step) {
          const found = score(pixels, y, x, size);
          if (found > 0) hits.push({ y, x, size, score: found });
        }
    }
    return merge(hits);
  };
}

const shared = (a: Found, b: Found) => {
  const along = (p: number, q: number) => Math.max(0, Math.min(p + a.size / 2, q + b.size / 2) - Math.max(p - a.size / 2, q - b.size / 2));
  const both = along(a.x, b.x) * along(a.y, b.y);
  return both / (a.size ** 2 + b.size ** 2 - both);
};

function merge(hits: Found[]) {
  let left = hits.sort((a, b) => b.score - a.score);
  const faces: Found[] = [];
  while (left.length) {
    const group = left.filter((h) => h === left[0] || shared(left[0], h) > 0.2);
    left = left.filter((h) => !group.includes(h));
    const mean = (key: "x" | "y" | "size") => group.reduce((sum, h) => sum + h[key], 0) / group.length;
    faces.push({ x: mean("x"), y: mean("y"), size: mean("size"), score: group.reduce((sum, h) => sum + h.score, 0) });
  }
  return faces.filter((f) => f.score > 8);
}

const near = (a: Found, b: Found) => Math.hypot(a.x - b.x, a.y - b.y) < Math.max(a.size, b.size) / 2 && Math.max(a.size / b.size, b.size / a.size) < 1.7;

// Faces are only found when they look at the camera, so each one is also followed for up to 3 seconds before and after.
function tracker(size: Size) {
  const tracks: Track[] = [];
  let active: Track[] = [];
  let recent: Buffer[] = [];
  let n = -1;

  const from = (pixels: Buffer, { x, y, size: side }: Found) => {
    const s = Math.min(Math.round(side), size.width, size.height);
    const at = (middle: number, max: number) => Math.min(max - s, Math.max(0, Math.round(middle - s / 2)));
    return follower(size, pixels, at(x, size.width), at(y, size.height), s, s);
  };
  const move = (track: Track, pixels: Buffer, at: number): Seen | null => {
    const [left, top, alike] = track.follow(pixels);
    const side = track.seen[0].size;
    return alike < ALIKE ? null : { n: at, x: left + side / 2, y: top + side / 2, size: side, score: 0 };
  };

  const start = (face: Found, pixels: Buffer) => {
    const track: Track = { seen: [{ ...face, n }], follow: from(pixels, face) };
    const before: Seen[] = [];
    for (let i = recent.length - 1; i >= 0; i--) {
      const seen = move(track, recent[i], n - recent.length + i);
      if (!seen) break;
      before.unshift(seen);
    }
    track.follow = from(pixels, face);
    const known = tracks.find((t) => !active.includes(t) && before.some((seen) => seen.n === t.seen.at(-1)!.n && near(seen, t.seen.at(-1)!)));
    if (!known) {
      track.seen.unshift(...before);
      tracks.push(track);
      return track;
    }
    known.seen.push(...before.filter((seen) => seen.n > known.seen.at(-1)!.n), track.seen[0]);
    known.follow = track.follow;
    return known;
  };

  const next = (pixels: Buffer, faces: Found[]) => {
    n++;
    const last = recent.at(-1);
    if (last && difference(last, pixels) > CUT) [active, recent] = [[], []];
    let left = faces.sort((a, b) => b.score - a.score);
    active = active.filter((track) => {
      const guess = move(track, pixels, n);
      const face = left.find((f) => near(f, guess ?? track.seen.at(-1)!));
      left = left.filter((f) => f !== face);
      if (face) {
        track.seen.push({ ...face, n });
        track.follow = from(pixels, face);
      } else if (guess && n - track.seen.findLast((s) => s.score)!.n <= HOLD) track.seen.push(guess);
      else return false;
      return true;
    });
    for (const face of left) active.push(start(face, pixels));
    recent = [...recent.slice(1 - HOLD), Buffer.from(pixels)];
  };
  return { tracks, next };
}

function difference(a: Buffer, b: Buffer) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 13) sum += Math.abs(a[i] - b[i]);
  return (13 * sum) / a.length;
}

async function toFace(seen: Seen[], file: string, { width, height }: Size, duration: number): Promise<Face> {
  const sizes = seen.filter((s) => s.score).map((s) => s.size).sort((a, b) => a - b);
  const side = sizes[Math.floor(sizes.length * 0.9)] * COVER;
  const [w, h] = [Math.min(1, side / width), Math.min(1, side / height)];
  const round = (n: number) => Math.round(n * 10_000) / 10_000;
  const moves = seen.map(({ n }, i): Moves[number] => {
    const [a, b, c] = [seen[Math.max(0, i - 1)], seen[i], seen[Math.min(seen.length - 1, i + 1)]];
    const place = (key: "x" | "y", max: number, part: number) => round(Math.min(1 - part, Math.max(0, (a[key] + 2 * b[key] + c[key]) / 4 / max - part / 2)));
    return [n / FPS, place("x", width, w), place("y", height, h)];
  });
  const best = seen.reduce((a, b) => (b.score > a.score ? b : a));
  const [left, top] = [Math.max(0, best.x - best.size * 0.6) / width, Math.max(0, best.y - best.size * 0.6) / height];
  const crop = `crop=iw*${(best.size * 1.2) / width}:iw*${(best.size * 1.2) / width}:iw*${left}:ih*${top},scale=114:114`;
  const { stdout } = await exec(FFMPEG, ["-v", "error", "-seek_timestamp", "1", "-ss", String(best.n / FPS), "-i", file, "-frames:v", "1", "-vf", crop, "-f", "mjpeg", "pipe:1"], { encoding: "buffer" });
  const [first, last] = [moves[0], moves.at(-1)!];
  return { image: `data:image/jpeg;base64,${stdout.toString("base64")}`, box: [first[1], first[2], round(w), round(h)], at: first[0], start: Math.max(0, first[0] - 1 / FPS), end: Math.min(duration, last[0] + 1 / FPS), moves };
}

async function detect(id: string, ratio: number, duration: number, onProgress: (part: number) => void) {
  const size = smallSize(ratio, Math.round(WIDTH * Math.max(1, 1 / ratio)));
  const find = await loadFinder(size);
  const { tracks, next } = tracker(size);
  let n = 0;
  await grayFrames(await smallStream(id, 360), size, 0, duration, FPS, (pixels) => {
    next(pixels, find(pixels));
    onProgress(Math.min(0.99, n++ / FPS / duration));
  });
  const weight = ({ seen }: Track) => seen.reduce((sum, s) => sum + s.score, 0);
  const kept = tracks.filter((t) => t.seen.filter((s) => s.score).length >= 4 && weight(t) >= 150).sort((a, b) => weight(b) - weight(a));
  const sharp = await smallStream(id, 720);
  const faces: Face[] = [];
  for (const { seen } of kept.slice(0, MAX_BLURS).sort((a, b) => a.seen[0].n - b.seen[0].n)) faces.push(await toFace(seen, sharp, size, duration));
  return faces;
}

const stored = (id: string) => path.join(videoDir(id), "faces.json");

export async function savedFaces(id: string): Promise<Face[] | null> {
  const [file, text] = await Promise.all([smallStream(id, 360), readFile(stored(id), "utf8").catch(() => null)]);
  const saved = text ? (JSON.parse(text) as { file: string; faces: Face[] }) : null;
  return saved?.file === file ? saved.faces : null;
}

export async function findFaces(id: string, ratio: number, duration: number): Promise<{ progress: number; faces?: Face[] }> {
  const faces = await savedFaces(id);
  if (faces) return { progress: 1, faces };
  const jobs = (g.__ytFaces ??= new Map());
  const file = await smallStream(id, 360);
  const running = jobs.get(file);
  if (running) return running;
  const job: { progress: number; faces?: Face[] } = { progress: 0 };
  jobs.set(file, job);
  detect(id, ratio, duration, (part) => (job.progress = part)).then(
    async (found) => {
      await writeFile(stored(id), JSON.stringify({ file, faces: found }));
      jobs.delete(file);
    },
    (e) => {
      console.error(`faces ${id} failed:`, (e as Error).message);
      job.faces = [];
    },
  );
  return job;
}
