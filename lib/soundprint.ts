import "server-only";
import { spawn } from "node:child_process";
import { FFMPEG } from "./transcode";

const RATE = 5512;
const SIZE = 2048;
const HOP = 512;
const [LOW, HIGH] = [300, 2000];
const BANDS = 33;
const QUIET = 1e-3;
const WINDOW = 32;
const CLOSE = 11;
const EDGE = 6;
const SHORTEST = 54;

const COS = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const SIN = Float64Array.from({ length: SIZE / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / SIZE));
const HANN = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
const EDGES = Array.from({ length: BANDS + 1 }, (_, i) => Math.round((LOW * (HIGH / LOW) ** (i / BANDS) * SIZE) / RATE));
const ORDER = Uint16Array.from({ length: SIZE }, (_, i) => {
  let order = 0;
  for (let b = 1, x = i; b < SIZE; b *= 2, x >>= 1) order = (order << 1) | (x & 1);
  return order;
});

function bands(samples: Float64Array) {
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  for (let i = 0; i < SIZE; i++) re[ORDER[i]] = samples[i] * HANN[i];
  for (let half = 1; half < SIZE; half *= 2) {
    const step = SIZE / (2 * half);
    for (let at = 0; at < SIZE; at += 2 * half) {
      for (let k = 0; k < half; k++) {
        const [a, b] = [at + k, at + k + half];
        const x = re[b] * COS[k * step] - im[b] * SIN[k * step];
        const y = re[b] * SIN[k * step] + im[b] * COS[k * step];
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
  return Array.from({ length: BANDS }, (_, b) => {
    let energy = 0;
    for (let i = EDGES[b]; i < EDGES[b + 1]; i++) energy += re[i] ** 2 + im[i] ** 2;
    return energy;
  });
}

// One 32-bit number for every 93 ms of sound: whether each pair of neighboring tones got further apart.
export function soundprint(input: string) {
  return new Promise<Uint32Array>((resolve, reject) => {
    const child = spawn(FFMPEG, ["-v", "error", "-i", input, "-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-f", "f32le", "pipe:1"], { stdio: ["ignore", "pipe", "ignore"] });
    const print: number[] = [];
    const samples = new Float64Array(SIZE);
    let filled = 0;
    let before: number[] | null = null;
    let rest = Buffer.alloc(0);
    child.stdout.on("data", (chunk: Buffer) => {
      const data = Buffer.concat([rest, chunk]);
      const whole = data.length - (data.length % 4);
      rest = data.subarray(whole);
      for (let at = 0; at < whole; at += 4) {
        samples[filled++] = data.readFloatLE(at);
        if (filled < SIZE) continue;
        const now = bands(samples);
        let value = 0;
        if (before && now.reduce((a, b) => a + b) > QUIET) for (let b = 0; b < 32; b++) if (now[b] - now[b + 1] > before[b] - before[b + 1]) value |= 1 << b;
        print.push(value >>> 0);
        before = now;
        samples.copyWithin(0, HOP);
        filled = SIZE - HOP;
      }
    });
    child.on("error", reject);
    child.on("close", () => resolve(Uint32Array.from(print)));
  });
}

function bits(x: number) {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

// The longest part of an upload that plays the original's sound, in seconds.
export function findSound(original: Uint32Array, upload: Uint32Array) {
  const places = new Map<number, number[]>();
  original.forEach((v, i) => v && (places.get(v)?.push(i) ?? places.set(v, [i])));
  const votes = new Map<number, number>();
  upload.forEach((v, i) => {
    if (!v) return;
    for (let b = -1; b < 32; b++) for (const p of places.get(b < 0 ? v : (v ^ (1 << b)) >>> 0) ?? []) votes.set(i - p, (votes.get(i - p) ?? 0) + 1);
  });
  const shifts = [...votes].sort((a, b) => b[1] - a[1]).slice(0, 10);
  let best = { start: 0, from: 0, length: 0 };
  for (const [shift] of shifts) {
    const gap = (i: number) => (upload[i] && original[i - shift] ? bits(upload[i] ^ original[i - shift]) : 16);
    const first = Math.max(0, shift);
    const end = Math.min(upload.length, original.length + shift);
    let sum = 0;
    let start = -1;
    let until = -1;
    for (let i = first; i < end; i++) {
      sum += gap(i) - (i - first >= WINDOW ? gap(i - WINDOW) : 0);
      if (i - first < WINDOW - 1 || sum > CLOSE * WINDOW) continue;
      if (start < 0 || i - until > WINDOW * 2) start = i - WINDOW + 1;
      until = i + 1;
      if (until - start <= best.length) continue;
      const unlike = (at: number) => Array.from({ length: EDGE }, (_, k) => gap(at + k)).reduce((a, b) => a + b) > CLOSE * EDGE;
      let [from, to] = [start, until];
      while (unlike(from)) from++;
      while (unlike(to - EDGE)) to--;
      if (to - from > best.length) best = { start: from, from: from - shift, length: to - from };
    }
  }
  const seconds = (frames: number) => (frames * HOP) / RATE;
  return best.length < SHORTEST ? null : { start: seconds(best.start), from: seconds(best.from), length: seconds(best.length) };
}
