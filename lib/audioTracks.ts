import "server-only";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { run } from "./db";
import type { Range } from "./editTypes";
import { languageName } from "./languages";
import { videoDir } from "./media";
import { FFMPEG } from "./transcode";

// hls.js can't swap the audio inside combined segments, so a dubbed video gets video-only copies, its own audio and one playlist per dub,
// all under tracks/. Folder names come from the content, because segments are cached forever.
type Manifest = { source: string; video: string; dubs: Record<string, string> };

const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";
const exec = promisify(execFile);
const hash = (...parts: (string | Buffer)[]) => parts.reduce((h, p) => h.update(p), createHash("sha1")).digest("hex").slice(0, 12);
const exists = (file: string) => stat(file).then(() => true, () => false);

const g = globalThis as typeof globalThis & { __ytTracks?: Map<string, Promise<unknown>> };
const busy = (g.__ytTracks ??= new Map());

const readMaster = (dir: string) => readFile(path.join(dir, "hls", "master.m3u8"), "utf8");
const readManifest = (dir: string): Promise<Manifest | null> => readFile(path.join(dir, "tracks", "manifest.json"), "utf8").then(JSON.parse, () => null);

const streams = (master: string) => [...master.matchAll(/^#EXT-X-STREAM-INF:(.+)\n(.+)$/gm)].map(([, info, uri]) => ({ info, uri, name: path.basename(path.dirname(uri)) }));

const toHls = (folder: string, codec = "copy") => [
  ...["-c", codec, "-f", "hls", "-hls_time", "4", "-hls_playlist_type", "vod", "-hls_segment_type", "fmp4", "-hls_flags", "independent_segments"],
  ...["-hls_fmp4_init_filename", "init.mp4", "-hls_segment_filename", path.join(folder, "%03d.m4s"), path.join(folder, "index.m3u8")],
];

async function firstFrame(file: string) {
  const { stdout } = await exec(FFPROBE, ["-v", "error", "-allowed_extensions", "ALL", "-select_streams", "v:0", "-read_intervals", "%+#1", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file]);
  return parseFloat(stdout) || 0;
}

async function hasAudio(file: string) {
  const { stdout } = await exec(FFPROBE, ["-v", "error", "-allowed_extensions", "ALL", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", file]);
  return stdout.trim() !== "";
}

async function make(root: string, name: string, args: (stage: string) => Promise<string[]>) {
  if (await exists(path.join(root, name))) return;
  const stage = path.join(root, `${name}.part`);
  await rm(stage, { recursive: true, force: true });
  await mkdir(stage, { recursive: true });
  // -copyts keeps the small start offsets that hold sound and picture together.
  await exec(FFMPEG, ["-nostdin", "-v", "error", "-y", "-copyts", ...(await args(stage))], { maxBuffer: 1024 * 1024 });
  await rename(stage, path.join(root, name));
}

async function build(id: string) {
  const dir = videoDir(id);
  const root = path.join(dir, "tracks");
  const files = (await readdir(path.join(dir, "dubs")).catch(() => [])).filter((f) => f.endsWith(".m4a"));
  if (!files.length) return rm(root, { recursive: true, force: true });

  const master = await readMaster(dir);
  const rungs = streams(master);
  const top = path.join(dir, "hls", rungs[0].uri);
  const start = await firstFrame(top);
  const next: Manifest = { source: hash(master), video: `v${hash(master)}`, dubs: {} };

  await make(root, next.video, async (stage) => {
    await Promise.all([...rungs.map((r) => r.name), "audio"].map((name) => mkdir(path.join(stage, name))));
    const inputs = rungs.flatMap((r) => ["-i", path.join(dir, "hls", r.uri)]);
    const video = rungs.flatMap((r, i) => ["-map", `${i}:v:0`, ...toHls(path.join(stage, r.name))]);
    if (await hasAudio(top)) return [...inputs, ...video, "-map", "0:a:0", ...toHls(path.join(stage, "audio"))];
    const { rows } = await run("select duration from videos where id = ?", [id]);
    const silence = ["-t", String(rows[0].duration), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"];
    return [...inputs, ...silence, ...video, "-map", `${rungs.length}:a:0`, ...toHls(path.join(stage, "audio"), "aac")];
  });

  const failed: string[] = [];
  for (const file of files) {
    const lang = path.basename(file, ".m4a");
    const source = path.join(dir, "dubs", file);
    const name = `${lang}-${hash(await readFile(source), String(start))}`;
    try {
      await make(root, name, async (stage) => ["-itsoffset", String(start), "-i", source, "-map", "0:a:0", ...toHls(stage)]);
      next.dubs[lang] = name;
    } catch (e) {
      failed.push(`${lang}: ${(e as Error).message.trim().split("\n").at(-1)}`);
    }
  }

  const previous = await readManifest(dir);
  if (JSON.stringify(previous) !== JSON.stringify(next)) {
    await writeFile(path.join(root, "manifest.next"), JSON.stringify(next));
    await rename(path.join(root, "manifest.next"), path.join(root, "manifest.json"));
    // Someone may still be watching the last build, so it stays until the next change.
    const keep = new Set(["manifest.json", ...[next, previous].flatMap((m) => (m ? [m.video, ...Object.values(m.dubs)] : []))]);
    await Promise.all((await readdir(root)).filter((f) => !keep.has(f)).map((f) => rm(path.join(root, f), { recursive: true, force: true })));
  }
  if (failed.length) throw new Error(`Audio tracks failed for ${failed.join("; ")}`);
}

async function cut(id: string, keep: Range[]) {
  const folder = path.join(videoDir(id), "dubs");
  const files = (await readdir(folder).catch(() => [])).filter((f) => f.endsWith(".m4a"));
  const parts = keep.map(([a, b], i) => `[0:a]apad,atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS[a${i}]`).join(";");
  const graph = `${parts};${keep.map((_, i) => `[a${i}]`).join("")}concat=n=${keep.length}:v=0:a=1[a]`;
  const cuts = files.map((f) => [path.join(folder, f), path.join(folder, `${f}.part`)]);
  await Promise.all(cuts.map(([file, part]) => exec(FFMPEG, ["-nostdin", "-v", "error", "-y", "-i", file, "-filter_complex", graph, "-map", "[a]", "-c:a", "aac", "-b:a", "192k", "-f", "mp4", part])));
  await Promise.all(cuts.map(([file, part]) => rename(part, file)));
}

function queue(videoId: string, work: () => Promise<void>): Promise<void> {
  const job = (busy.get(videoId) ?? Promise.resolve()).then(work);
  const settled = job.catch(() => {}).then(() => {
    if (busy.get(videoId) === settled) busy.delete(videoId);
  });
  busy.set(videoId, settled);
  return job;
}

export const packageTracks = (videoId: string) => queue(videoId, () => build(videoId));

// The ranges count from the video's first frame, like the dub files themselves.
export const cutDubs = (videoId: string, keep: Range[]) => queue(videoId, () => cut(videoId, keep).then(() => build(videoId)));

export async function dubbedMaster(id: string) {
  const dir = videoDir(id);
  const manifest = await readManifest(dir);
  if (!manifest) return null;
  const { rows } = await run("select l.lang, v.language from video_languages l join videos v on v.id = l.video_id where l.video_id = ? and l.audio = 'published' order by l.lang", [id]);
  const dubs = rows.map((r) => r.lang as string).filter((lang) => manifest.dubs[lang]);
  const original = rows[0]?.language as string | null | undefined;
  if (!dubs.length || !original) return null;
  const master = await readMaster(dir);
  if (hash(master) !== manifest.source) return null;
  const track = (name: string, lang: string, folder: string, first: boolean) =>
    `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="${name}",LANGUAGE="${lang}",DEFAULT=${first ? "YES" : "NO"},AUTOSELECT=YES,URI="tracks/${folder}/index.m3u8"`;
  return [
    "#EXTM3U",
    "#EXT-X-VERSION:7",
    track(`${languageName(original)} original`, original, `${manifest.video}/audio`, true),
    ...dubs.map((lang) => track(languageName(lang), lang, manifest.dubs[lang], false)),
    ...streams(master).flatMap((s) => {
      const info = s.info.includes("mp4a") ? s.info : s.info.replace(/CODECS="([^"]+)"/, 'CODECS="$1,mp4a.40.2"');
      return [`#EXT-X-STREAM-INF:${info},AUDIO="audio"`, `tracks/${manifest.video}/${s.name}/index.m3u8`];
    }),
    "",
  ].join("\n");
}
