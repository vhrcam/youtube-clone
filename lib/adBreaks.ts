import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { evenBreaks, type VideoAds } from "./adTypes";
import { run } from "./db";
import { videoDir } from "./media";

const exec = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";

type Pause = [start: number, end: number];

const g = globalThis as typeof globalThis & { __ytPauses?: Map<string, Pause[]> };

export function videoAds(r: Record<string, unknown>): VideoAds {
  const stored = r.ad_breaks ? (JSON.parse(r.ad_breaks as string) as { auto: boolean; at: number[]; manual?: number[] }) : null;
  return {
    on: Boolean(r.ads_on),
    rating: r.ad_rating ? (JSON.parse(r.ad_rating as string) as string[]) : null,
    auto: stored?.auto ?? true,
    slots: stored?.at ?? evenBreaks(Number(r.duration)),
    manual: stored?.manual ?? [],
  };
}

async function pauses(id: string, version: unknown): Promise<Pause[]> {
  const cache = (g.__ytPauses ??= new Map());
  const key = `${id}:${version}`;
  const known = cache.get(key);
  if (known) return known;
  const file = path.join(videoDir(id), "hls", "master.m3u8");
  const args = ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", "silencedetect=noise=-38dB:d=0.35", "-f", "null", "-"];
  const { stderr } = await exec(FFMPEG, args, { maxBuffer: 16 * 1024 * 1024 }).catch(() => ({ stderr: "" }));
  const found = [...stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m): Pause => [Number(m[1]) - Number(m[2]), Number(m[1])]);
  if (cache.size > 200) cache.clear();
  cache.set(key, found);
  return found;
}

export async function suggestBreaks(id: string) {
  const { rows } = await run("select duration, edited_at from videos where id = ? and status = 'ready' and is_short = 0", [id]);
  const targets = evenBreaks(Number(rows[0]?.duration ?? 0));
  const quiet = targets.length ? await pauses(id, rows[0].edited_at) : [];
  const middle = ([a, b]: Pause) => (a + b) / 2;
  const at = targets.map((t) => {
    const best = quiet.filter((q) => Math.abs(middle(q) - t) <= 60).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
    return Math.round((best ? middle(best) : t) * 10) / 10;
  });
  return { at, pauses: quiet };
}

export async function placeBreaks(id: string) {
  const { at } = await suggestBreaks(id);
  await run(
    `update videos set ad_breaks = json_set(coalesce(ad_breaks, '{}'), '$.auto', json('true'), '$.at', json(?))
     where id = ? and coalesce(ad_breaks ->> '$.auto', 1)`,
    [JSON.stringify(at), id],
  );
}
