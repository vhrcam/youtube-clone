import { execFile, spawn } from "node:child_process";
import { mkdir, readdir, rm } from "node:fs/promises";
import { promisify } from "node:util";
import { placeBreaks } from "./adBreaks";
import { autoCaptions } from "./autocaptions";
import { findClaims } from "./claims";
import { scanCopyright } from "./copyright";
import { run } from "./db";
import { locked } from "./features";
import { TOO_LONG } from "./featureTypes";
import { videoDir, VIDEOS } from "./media";
import path from "./path";

export const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";
export const exec = promisify(execFile);

export { VIDEOS, videoDir };

export const LADDER = [
  { p: 1080, kbps: 4500 },
  { p: 720, kbps: 2500 },
  { p: 480, kbps: 1100 },
  { p: 360, kbps: 650 },
  { p: 240, kbps: 350 },
  { p: 144, kbps: 160 },
];

export type Probe = { width: number; height: number; duration: number; audio: boolean; still: boolean };

export async function probe(file: string): Promise<Probe> {
  const { stdout } = await exec(FFPROBE, [
    "-v", "error",
    "-show_entries", "stream=codec_type,width,height,avg_frame_rate:stream_side_data=rotation:format=duration",
    "-of", "json", file,
  ]);
  const info = JSON.parse(stdout) as {
    streams?: { codec_type?: string; width?: number; height?: number; avg_frame_rate?: string; side_data_list?: { rotation?: number }[] }[];
    format?: { duration?: string };
  };
  const video = info.streams?.find((s) => s.codec_type === "video");
  if (!video) throw new Error("No video stream");
  const turned = Math.abs(Number(video.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0)) === 90;
  const [w, h] = [Number(video.width) || 1, Number(video.height) || 1];
  const [frames, seconds] = (video.avg_frame_rate ?? "").split("/").map(Number);
  return {
    width: turned ? h : w,
    height: turned ? w : h,
    duration: Number(info.format?.duration) || (await measureDuration(file)),
    audio: Boolean(info.streams?.some((s) => s.codec_type === "audio")),
    still: frames / seconds <= 5,
  };
}

async function measureDuration(file: string) {
  const { stderr } = await exec(FFMPEG, ["-v", "info", "-nostats", "-i", file, "-map", "0:v:0", "-c", "copy", "-f", "null", "-"]).catch((e) => e as { stderr: string });
  const times = [...String(stderr).matchAll(/time=(\d+):(\d+):([\d.]+)/g)];
  const last = times.at(-1);
  return last ? Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) : 0;
}

export const isShort = (p: Probe) => p.duration <= 180 && p.height >= p.width;

function storyboardPlan(p: Probe) {
  const interval = p.duration <= 120 ? 1 : p.duration <= 600 ? 2 : p.duration <= 1800 ? 5 : 10;
  const landscape = p.width >= p.height;
  const width = landscape ? 160 : even((90 * p.width) / p.height);
  const height = landscape ? even((160 * p.height) / p.width) : 160;
  return { cols: 10, rows: 10, width, height, interval, count: Math.max(1, Math.ceil(p.duration / interval)) };
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

function encodeArgs(source: string, dir: string, p: Probe) {
  const short = Math.min(p.width, p.height);
  const rungs = LADDER.filter((r) => r.p <= short);
  if (!rungs.length) rungs.push(LADDER[LADDER.length - 1]);
  const landscape = p.width >= p.height;
  const sb = storyboardPlan(p);
  const outs = rungs.map((_, i) => `[v${i}]`).join("");
  const scales = rungs.map((r, i) => {
    const long = even((r.p * Math.max(p.width, p.height)) / short);
    const [w, h] = landscape ? [long, r.p] : [r.p, long];
    return `[v${i}]scale=${w}:${h}:flags=bicubic,setsar=1,format=yuv420p[o${i}]`;
  });
  const filter = [
    `[0:v]split=${rungs.length + 1}${outs}[sbin]`,
    ...scales,
    `[sbin]fps=1/${sb.interval},scale=${sb.width}:${sb.height},tile=${sb.cols}x${sb.rows}[sb]`,
  ].join(";");
  const args = ["-v", "error", "-y", "-nostats", "-progress", "pipe:1", "-i", source, "-filter_complex", filter];
  rungs.forEach((r, i) => {
    args.push("-map", `[o${i}]`);
    if (p.audio) args.push("-map", "0:a:0");
    const hw = i === 0 && r.p >= 720 && !p.still;
    args.push(
      `-c:v:${i}`, hw ? "h264_videotoolbox" : "libx264",
      ...(hw ? [`-b:v:${i}`, `${r.kbps}k`] : [`-crf:v:${i}`, "21"]),
      `-maxrate:v:${i}`, `${Math.round(r.kbps * 1.5)}k`,
      `-bufsize:v:${i}`, `${r.kbps * 2}k`,
    );
  });
  args.push(
    "-preset", "veryfast", "-profile:v", "high", "-sc_threshold", "0",
    "-force_key_frames", `expr:gte(t,n_forced*${p.still ? 10 : 2})`,
  );
  if (p.audio) args.push("-af", `apad=whole_dur=${p.duration}`, "-c:a", "aac", "-b:a", "128k", "-ac", "2");
  const streams = rungs.map((r, i) => (p.audio ? `v:${i},a:${i},name:${r.p}p` : `v:${i},name:${r.p}p`)).join(" ");
  args.push(
    "-f", "hls", "-hls_time", p.still ? "10" : "4", "-hls_playlist_type", "vod",
    "-hls_segment_type", "fmp4", "-hls_flags", "independent_segments",
    "-hls_fmp4_init_filename", "init.mp4",
    "-hls_segment_filename", path.join(dir, "hls", "%v", "%03d.m4s"),
    "-master_pl_name", "master.m3u8",
    "-var_stream_map", streams,
    path.join(dir, "hls", "%v", "index.m3u8"),
    "-map", "[sb]", "-c:v", "mjpeg", "-q:v", "5", "-start_number", "0", "-f", "image2",
    path.join(dir, "sb", "%d.jpg"),
  );
  return { args, qualities: rungs.map((r) => r.p), storyboard: sb };
}

export function ffmpeg(args: string[], duration: number, onProgress: (fraction: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ FFMPEG, args, { stdio: ["ignore", "pipe", "pipe"] });
    let errors = "";
    let buffer = "";
    child.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const m = /^out_time_us=(\d+)/.exec(line);
        if (m && duration > 0) onProgress(Math.min(1, Number(m[1]) / 1e6 / duration));
      }
    });
    child.stderr.on("data", (chunk: Buffer) => (errors = (errors + chunk.toString()).slice(-4000)));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(errors.trim() || `ffmpeg exited with ${code}`))));
  });
}

export async function firstFrame(file: string) {
  const { stdout } = await exec(FFPROBE, ["-v", "error", "-allowed_extensions", "ALL", "-select_streams", "v:0", "-read_intervals", "%+#1", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file]);
  return parseFloat(stdout) || 0;
}

export async function grabFrame(source: string, at: number) {
  const { stdout } = await exec(
    FFMPEG,
    ["-v", "error", "-ss", at.toFixed(2), "-i", source, "-frames:v", "1", "-f", "image2", "-c:v", "mjpeg", "-q:v", "2", "pipe:1"],
    { encoding: "buffer", maxBuffer: 50 * 1024 * 1024 },
  );
  return stdout;
}

const SIDE = 32;
const DARK = 24;
const LINES = Array.from({ length: SIDE }, (_, i) => i);

// 64 bits that say where a picture gets brighter from left to right, leaving out black bars around it.
function pictureHash(frame: Buffer) {
  const lit = (y: number, x: number) => frame[y * SIDE + x] > DARK;
  const rows = LINES.filter((y) => LINES.some((x) => lit(y, x)));
  const columns = LINES.filter((x) => LINES.some((y) => lit(y, x)));
  if (rows.length < 8 || columns.length < 9) return "0".repeat(16);
  const [top, left] = [rows[0], columns[0]];
  const [high, wide] = [rows.at(-1)! + 1 - top, columns.at(-1)! + 1 - left];
  const light = (row: number, column: number) => {
    let sum = 0;
    for (let k = 0; k < 16; k++) {
      const y = top + ((row + (Math.floor(k / 4) + 0.5) / 4) * high) / 8;
      const x = left + ((column + ((k % 4) + 0.5) / 4) * wide) / 9;
      sum += frame[Math.floor(y) * SIDE + Math.floor(x)];
    }
    return sum;
  };
  let hex = "";
  for (let row = 0; row < 8; row++) {
    const cells = Array.from({ length: 9 }, (_, column) => light(row, column));
    const byte = cells.slice(1).reduce((bits, cell, i) => (bits << 1) | Number(cells[i] < cell), 0);
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

export async function fingerprint(id: string, lowest: number, rung = `${lowest}p`) {
  const input = path.join(videoDir(id), "hls", rung, "index.m3u8");
  const { stdout } = await exec(
    FFMPEG,
    ["-v", "error", "-i", input, "-vf", `fps=1,scale=${SIDE}:${SIDE}:flags=area,format=gray`, "-f", "rawvideo", "pipe:1"],
    { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 },
  );
  const hashes: string[] = [];
  for (let f = 0; f + SIDE * SIDE <= stdout.length; f += SIDE * SIDE) hashes.push(pictureHash(stdout.subarray(f, f + SIDE * SIDE)));
  await run("update videos set fingerprint = ? where id = ?", [JSON.stringify(hashes), id]);
}

export async function writeThumbnail(input: Buffer, dir: string, name: string, vertical: boolean) {
  const sharp = (await import("sharp")).default;
  await mkdir(path.join(dir, "thumbs"), { recursive: true });
  const [w, h] = vertical ? [720, 1280] : [1280, 720];
  const base = sharp(input).rotate();
  await base.clone().resize(w, h, { fit: "cover" }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(dir, "thumbs", `${name}.jpg`));
  await base.clone().resize(w / 4, h / 4, { fit: "cover" }).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(dir, "thumbs", `${name}_mq.jpg`));
}

export async function render(source: string, dir: string, onProgress?: (percent: number) => void) {
  const info = await probe(source);
  await rm(path.join(dir, "hls"), { recursive: true, force: true });
  await rm(path.join(dir, "sb"), { recursive: true, force: true });
  await mkdir(path.join(dir, "sb"), { recursive: true });
  const { args, qualities, storyboard } = encodeArgs(source, dir, info);
  for (const q of qualities) await mkdir(path.join(dir, "hls", `${q}p`), { recursive: true });
  for (let i = 0; i < 3; i++) {
    const at = info.duration * [0.25, 0.5, 0.75][i];
    await writeThumbnail(await grabFrame(source, at), dir, `auto${i + 1}`, info.height > info.width);
  }
  let last = 0;
  await ffmpeg(args, info.duration, (f) => {
    const percent = Math.floor(f * 100);
    if (percent === last) return;
    last = percent;
    onProgress?.(percent);
  });
  const sheets = (await readdir(path.join(dir, "sb"))).filter((f) => f.endsWith(".jpg")).length;
  return { info, qualities, sheets, storyboard };
}

const LONGEST = 15 * 60 + 1;

export async function processVideo(id: string, source = path.join(videoDir(id), "source"), onProgress?: (percent: number) => void, onReady?: (id: string) => Promise<unknown>) {
  const dir = videoDir(id);
  const { rows } = await run("update videos set status = 'processing', progress = 0, error = null, updated_at = ? where id = ? returning channel_id", [Date.now(), id]);
  try {
    if ((await probe(source)).duration > LONGEST && (await locked(rows[0].channel_id as string, "longVideos"))) throw new Error(TOO_LONG);
    const { info, qualities, sheets, storyboard } = await render(source, dir, (percent) => {
      onProgress?.(percent);
      run("update videos set progress = ? where id = ?", [percent, id]).catch(() => {});
    });
    const short = isShort(info);
    await run(
      `update videos set status = 'ready', finishing = 1, progress = 100, duration = ?, width = ?, height = ?, is_short = case when live is null then ? else 0 end,
         qualities = ?, storyboard = ?, updated_at = ? where id = ?`,
      [info.duration, info.width, info.height, short ? 1 : 0, JSON.stringify(qualities), JSON.stringify({ ...storyboard, sheets }), Date.now(), id],
    );
  } catch (e) {
    await run("update videos set status = 'failed', error = ?, updated_at = ? where id = ?", [String((e as Error).message).slice(0, 500), Date.now(), id]);
    throw e;
  }
  await step(id, "copyright scan", checkCopyright(id));
  await onReady?.(id);
  await finishVideo(id);
}

const step = (id: string, name: string, work: Promise<unknown>) => work.catch((e) => console.error(`${name} ${id} failed:`, (e as Error).message));

async function checkCopyright(id: string) {
  const { rows } = await run("select qualities from videos where id = ?", [id]);
  await fingerprint(id, Math.min(...(JSON.parse(rows[0].qualities as string) as number[])));
  await scanCopyright(id);
  await findClaims(id);
  await run("update videos set finishing = 2 where id = ? and finishing = 1", [id]);
}

export async function finishVideo(id: string) {
  const { rows } = await run("select * from videos where id = ?", [id]);
  if (!rows[0]) return;
  if (!rows[0].fingerprint || rows[0].finishing === 1) await step(id, "copyright scan", checkCopyright(id));
  await step(id, "auto captions", autoCaptions(id));
  await step(id, "ad breaks", placeBreaks(id));
  await run("update videos set finishing = 0 where id = ?", [id]);
}

type Queue = { chain: Promise<unknown>; pending: Set<string> };
const g = globalThis as typeof globalThis & { __ytQueue?: Queue };
const queue = (g.__ytQueue ??= { chain: Promise.resolve(), pending: new Set() });

export const jobsIdle = () => queue.chain;

export function runJob(key: string, job: () => Promise<unknown>) {
  if (queue.pending.has(key)) return false;
  queue.pending.add(key);
  queue.chain = queue.chain
    .then(job)
    .catch((e) => console.error(`job ${key} failed:`, (e as Error).message))
    .finally(() => queue.pending.delete(key));
  return true;
}

export function enqueue(id: string, after?: (id: string) => Promise<unknown>) {
  if (queue.pending.has(id)) return;
  queue.pending.add(id);
  queue.chain = queue.chain
    .then(() => processVideo(id, undefined, undefined, after))
    .catch((e) => console.error(`processing ${id} failed:`, (e as Error).message))
    .finally(() => queue.pending.delete(id));
}
