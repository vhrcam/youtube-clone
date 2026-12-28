import "server-only";
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { audioFile, videoDir } from "./media";
import { FFMPEG } from "./transcode";

const RATE = 4000;
const POINTS = 4000;

function peaks(input: string, seconds: number) {
  const out = Buffer.alloc(Math.min(POINTS, Math.max(1, Math.ceil(seconds * 50))));
  const step = (seconds * RATE) / out.length;
  return new Promise<Buffer>((resolve, reject) => {
    const child = spawn(FFMPEG, ["-v", "error", "-i", input, "-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-f", "s8", "pipe:1"], { stdio: ["ignore", "pipe", "ignore"] });
    let n = 0;
    child.stdout.on("data", (chunk: Buffer) => {
      for (const sample of new Int8Array(chunk.buffer, chunk.byteOffset, chunk.length)) {
        const i = Math.min(out.length - 1, Math.floor(n++ / step));
        out[i] = Math.max(out[i], Math.abs(sample));
      }
    });
    child.on("error", reject);
    child.on("close", () => resolve(n ? out : Buffer.alloc(0)));
  });
}

async function cached(file: string, input: string, seconds: number) {
  const known = await readFile(file).catch(() => null);
  if (known) return known;
  const wave = await peaks(input, seconds);
  await writeFile(file, wave).catch(() => {});
  return wave;
}

export const videoWave = (id: string, seconds: number) => cached(path.join(videoDir(id), "sb", "wave"), path.join(videoDir(id), "hls", "master.m3u8"), seconds);
export const trackWave = (id: string, seconds: number) => cached(audioFile(id).replace(/mp3$/, "wave"), audioFile(id), seconds);
