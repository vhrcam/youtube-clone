import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { evenBreaks } from "./adTypes";
import { run } from "./db";
import { videoDir } from "./media";

const exec = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";

async function pauses(id: string) {
  const file = path.join(videoDir(id), "hls", "master.m3u8");
  const args = ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", "silencedetect=noise=-38dB:d=0.35", "-f", "null", "-"];
  const { stderr } = await exec(FFMPEG, args, { maxBuffer: 16 * 1024 * 1024 }).catch(() => ({ stderr: "" }));
  return [...stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m) => ({ at: Number(m[1]) - Number(m[2]) / 2, length: Number(m[2]) }));
}

export async function placeBreaks(id: string) {
  const { rows } = await run("select duration from videos where id = ? and status = 'ready' and is_short = 0", [id]);
  const targets = evenBreaks(Number(rows[0]?.duration ?? 0));
  const quiet = targets.length ? await pauses(id) : [];
  const at = targets.map((t) => {
    const best = quiet.filter((q) => Math.abs(q.at - t) <= 60).sort((a, b) => b.length - a.length)[0];
    return Math.round(best?.at ?? t);
  });
  await run("update videos set ad_breaks = ? where id = ?", [JSON.stringify({ auto: true, at }), id]);
  return at;
}
