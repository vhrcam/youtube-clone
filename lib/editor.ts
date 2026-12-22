import "server-only";
import { access, copyFile, cp, link, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { placeBreaks, videoAds } from "./adBreaks";
import { scanCopyright } from "./copyright";
import { run } from "./db";
import { audioFile, UPLOADS, videoDir } from "./media";
import { ffmpeg, fingerprint, probe, render, runJob, type Probe } from "./transcode";

export type Range = [number, number];
export type AudioMix = { track: string; start: number; mix: number };
export type Blur = { box: [number, number, number, number]; start: number; end: number };
export type Edit = { keep: Range[] | null; audio: AudioMix | null; blurs?: Blur[] | null };
export type EditState = { status: "idle" | "processing" | "failed"; progress: number; edited: boolean };

const exists = (file: string) => access(file).then(() => true, () => false);

export async function editState(videoId: string): Promise<EditState> {
  const { rows } = await run("select edit_status, edit_progress, edited_at from videos where id = ?", [videoId]);
  const r = rows[0];
  return {
    status: r?.edit_status === "processing" ? "processing" : r?.edit_status === "failed" ? "failed" : "idle",
    progress: Number(r?.edit_progress ?? 0),
    edited: r?.edited_at != null,
  };
}

export function keepRanges(duration: number, trim: Range, cuts: Range[]): Range[] {
  const [start, end] = [Math.max(0, trim[0]), Math.min(duration, trim[1])];
  const holes = cuts
    .map(([a, b]): Range => [Math.max(start, Math.min(a, b)), Math.min(end, Math.max(a, b))])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const keep: Range[] = [];
  let at = start;
  for (const [a, b] of holes) {
    if (a > at) keep.push([at, a]);
    at = Math.max(at, b);
  }
  if (end > at) keep.push([at, end]);
  return keep.filter(([a, b]) => b - a >= 0.1);
}

async function originalSource(id: string) {
  const dir = videoDir(id);
  const saved = (await readdir(dir)).find((f) => f.startsWith("original"));
  if (saved) return path.join(dir, saved);
  const { rows } = await run("select file_name from videos where id = ?", [id]);
  const name = rows[0]?.file_name as string | undefined;
  const seed = path.join(UPLOADS, "seed");
  const found = name ? ((await readdir(seed, { recursive: true }).catch(() => [])) as string[]).find((f) => path.basename(f) === name) : undefined;
  for (const file of [path.join(dir, "source"), ...(found ? [path.join(seed, found)] : [])]) {
    if (!(await exists(file))) continue;
    const target = path.join(dir, `original${path.extname(file)}`);
    await link(file, target).catch(() => copyFile(file, target));
    return target;
  }
  const master = await readFile(path.join(dir, "hls", "master.m3u8"), "utf8");
  const top = master.split("\n").find((l) => l && !l.startsWith("#"))!;
  const target = path.join(dir, "original.mp4");
  await ffmpeg(["-y", "-v", "error", "-i", path.join(dir, "hls", top), "-c", "copy", "-movflags", "+faststart", target], 0, () => {});
  return target;
}

function cutArgs(source: string, keep: Range[], audio: boolean, out: string) {
  const graph = keep
    .map(([a, b], i) => `[0:v]trim=start=${a}:end=${b},setpts=PTS-STARTPTS[v${i}]${audio ? `;[0:a]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS[a${i}]` : ""}`)
    .join(";");
  const inputs = keep.map((_, i) => `[v${i}]${audio ? `[a${i}]` : ""}`).join("");
  return [
    "-y", "-v", "error", "-progress", "pipe:1", "-nostats", "-i", source,
    "-filter_complex", `${graph};${inputs}concat=n=${keep.length}:v=1:a=${audio ? 1 : 0}[v]${audio ? "[a]" : ""}`,
    "-map", "[v]", ...(audio ? ["-map", "[a]"] : []),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
    ...(audio ? ["-c:a", "aac", "-b:a", "192k"] : []),
    "-movflags", "+faststart", out,
  ];
}

function blurArgs(input: string, blurs: Blur[], info: Probe, out: string) {
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  const parts = blurs.map(({ box: [x, y, w, h] }) => {
    const [cw, ch] = [even(info.width * w), even(info.height * h)];
    return { cw, ch, cx: Math.min(info.width - cw, even(info.width * x)), cy: Math.min(info.height - ch, even(info.height * y)), r: Math.max(2, Math.floor(Math.min(cw, ch) / 8)) };
  });
  const split = `[0:v]split=${blurs.length + 1}[base]${blurs.map((_, i) => `[s${i}]`).join("")}`;
  const crops = parts.map((p, i) => `[s${i}]crop=${p.cw}:${p.ch}:${p.cx}:${p.cy},boxblur=${p.r}:3[b${i}]`);
  const overlays = parts.map((p, i) => `[${i ? `o${i}` : "base"}][b${i}]overlay=${p.cx}:${p.cy}:enable='between(t,${blurs[i].start.toFixed(3)},${blurs[i].end.toFixed(3)})'${i === parts.length - 1 ? "[v]" : `[o${i + 1}]`}`);
  return [
    "-y", "-v", "error", "-progress", "pipe:1", "-nostats", "-i", input,
    "-filter_complex", [split, ...crops, ...overlays].join(";"),
    "-map", "[v]", ...(info.audio ? ["-map", "0:a", "-c:a", "copy"] : []),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out,
  ];
}

function mixArgs(input: string, a: AudioMix, info: Probe, out: string) {
  const ms = Math.round(a.start * 1000);
  const track = `[1:a]adelay=${ms}:all=1,volume=${Math.min(1, 2 * a.mix).toFixed(2)}`;
  const graph = info.audio
    ? `${track}[t];[0:a]volume=${Math.min(1, 2 * (1 - a.mix)).toFixed(2)}[o];[o][t]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[a]`
    : `${track},apad[a]`;
  return [
    "-y", "-v", "error", "-progress", "pipe:1", "-nostats", "-i", input, "-i", audioFile(a.track),
    "-filter_complex", graph, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
    ...(info.audio ? [] : ["-t", String(info.duration)]), "-movflags", "+faststart", out,
  ];
}

const stamp = (t: number) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, "0")}`;
};
const seconds = (s: string) => s.split(":").map(Number).reduce((a, n) => a * 60 + n, 0);

function mapTime(t: number, keep: Range[]) {
  let offset = 0;
  for (const [a, b] of keep) {
    if (t < a) return offset;
    if (t <= b) return offset + t - a;
    offset += b - a;
  }
  return offset;
}

async function shiftCaptions(dir: string, keep: Range[]) {
  const folder = path.join(dir, "captions");
  for (const file of (await readdir(folder).catch(() => [] as string[])).filter((f) => f.endsWith(".vtt"))) {
    const text = await readFile(path.join(folder, file), "utf8");
    const blocks = text.replace(/\r/g, "").split(/\n{2,}/).flatMap((block) => {
      const m = /((?:\d+:)?\d{2}:\d{2}\.\d{3}) --> ((?:\d+:)?\d{2}:\d{2}\.\d{3})/.exec(block);
      if (!m) return [block];
      const [start, end] = [mapTime(seconds(m[1]), keep), mapTime(seconds(m[2]), keep)];
      return end - start < 0.05 ? [] : [block.replace(m[0], `${stamp(start)} --> ${stamp(end)}`)];
    });
    await writeFile(path.join(folder, file), blocks.join("\n\n").trimEnd() + "\n");
  }
}

async function moveBreaks(id: string, edit: Edit | null) {
  const { rows } = await run("select * from videos where id = ?", [id]);
  const { auto, breaks } = videoAds(rows[0]);
  if (auto || (!edit && breaks.length)) return placeBreaks(id);
  const keep = edit?.keep;
  if (!keep) return;
  const at = breaks.filter((t) => keep.some(([a, b]) => t > a && t < b)).map((t) => Math.round(mapTime(t, keep) * 10) / 10);
  await run("update videos set ad_breaks = ? where id = ?", [JSON.stringify({ auto: false, at }), id]);
}

async function applyEdit(id: string, edit: Edit | null) {
  const dir = videoDir(id);
  const version = `v${Date.now().toString(36)}`;
  const stage = path.join(dir, `stage-${version}`);
  const progress = (p: number) => run("update videos set edit_progress = ? where id = ?", [Math.min(99, Math.round(p)), id]).catch(() => {});
  try {
    for (const entry of await readdir(dir)) if (entry.startsWith("stage-")) await rm(path.join(dir, entry), { recursive: true, force: true });
    const original = await originalSource(id);
    const edited = path.join(dir, "edited.mp4");
    await mkdir(stage, { recursive: true });
    let source = original;
    if (edit) {
      source = (await exists(edited)) ? edited : original;
      const map = (t: number) => (edit.keep ? mapTime(t, edit.keep) : t);
      const blurs = (edit.blurs ?? []).map((b) => ({ ...b, start: map(b.start), end: map(b.end) })).filter((b) => b.end - b.start > 0.05);
      const steps = [edit.keep, blurs.length, edit.audio].filter(Boolean).length;
      const share = 40 / steps;
      let step = 0;
      const last = (n: number) => n === steps - 1;
      if (edit.keep) {
        const out = path.join(stage, last(step) ? "edited.mp4" : "cut.mp4");
        const total = edit.keep.reduce((s, [a, b]) => s + b - a, 0);
        await ffmpeg(cutArgs(source, edit.keep, (await probe(source)).audio, out), total, (f) => progress(f * share));
        source = out;
        step++;
      }
      if (blurs.length) {
        const out = path.join(stage, last(step) ? "edited.mp4" : "blurred.mp4");
        const info = await probe(source);
        const at = step;
        await ffmpeg(blurArgs(source, blurs, info, out), info.duration, (f) => progress((at + f) * share));
        source = out;
        step++;
      }
      if (edit.audio) {
        const out = path.join(stage, "edited.mp4");
        const info = await probe(source);
        const at = step;
        await ffmpeg(mixArgs(source, { ...edit.audio, start: map(edit.audio.start) }, info, out), info.duration, (f) => progress((at + f) * share));
        source = out;
      }
    }
    const { info, qualities, sheets, storyboard } = await render(source, stage, (p) => progress(edit ? 40 + p * 0.6 : p));
    const previous = /^(v[\w]+)\//m.exec(await readFile(path.join(dir, "hls", "master.m3u8"), "utf8").catch(() => ""))?.[1] ?? null;
    await rename(path.join(stage, "hls"), path.join(dir, "hls", version));
    const master = (await readFile(path.join(dir, "hls", version, "master.m3u8"), "utf8")).replace(/^(?!#)(\S+)$/gm, `${version}/$1`);
    await writeFile(path.join(dir, "hls", "master.next"), master);
    await rename(path.join(dir, "hls", "master.next"), path.join(dir, "hls", "master.m3u8"));
    for (const folder of ["sb", "thumbs"]) {
      await rm(path.join(dir, folder), { recursive: true, force: true });
      await rename(path.join(stage, folder), path.join(dir, folder));
    }
    const backup = path.join(dir, "captions-original");
    if (edit) {
      if (edit.keep) {
        if (!(await exists(backup)) && (await exists(path.join(dir, "captions")))) await cp(path.join(dir, "captions"), backup, { recursive: true });
        await shiftCaptions(dir, edit.keep);
      }
      await rename(source, edited);
    } else {
      await rm(edited, { force: true });
      if (await exists(backup)) {
        await rm(path.join(dir, "captions"), { recursive: true, force: true });
        await rename(backup, path.join(dir, "captions"));
      }
    }
    for (const entry of await readdir(path.join(dir, "hls"))) {
      const keepEntry = entry === "master.m3u8" || entry === version || (previous ? entry === previous : /^\d+p$/.test(entry));
      if (!keepEntry) await rm(path.join(dir, "hls", entry), { recursive: true, force: true });
    }
    await rm(stage, { recursive: true, force: true });
    await run(
      `update videos set duration = ?, width = ?, height = ?, qualities = ?, storyboard = ?, edit_status = null, edit_progress = 100,
         edited_at = ?, updated_at = ? where id = ?`,
      [info.duration, info.width, info.height, JSON.stringify(qualities), JSON.stringify({ ...storyboard, sheets }), edit ? Date.now() : null, Date.now(), id],
    );
    await moveBreaks(id, edit);
    if (!edit) await run("delete from video_music where video_id = ?", [id]);
    else if (edit.audio) await run("insert or replace into video_music (video_id, track_id, start, created_at) values (?, ?, ?, ?)", [id, edit.audio.track, edit.audio.start, Date.now()]);
    const lowest = Math.min(...qualities);
    await fingerprint(id, lowest, `${version}/${lowest}p`)
      .then(() => scanCopyright(id))
      .catch((e) => console.error(`copyright scan ${id} failed:`, (e as Error).message));
  } catch (e) {
    console.error(`edit ${id} failed:`, (e as Error).message);
    await rm(stage, { recursive: true, force: true });
    await run("update videos set edit_status = 'failed', edit_progress = 0 where id = ?", [id]);
  }
}

export async function sweepEdits() {
  await run("update videos set edit_status = 'failed', edit_progress = 0 where edit_status = 'processing'");
}

export async function startEdit(id: string, edit: Edit | null) {
  const { rows } = await run("update videos set edit_status = 'processing', edit_progress = 0 where id = ? and coalesce(edit_status, '') != 'processing' returning id", [id]);
  if (!rows.length) return false;
  runJob(`edit:${id}:${Date.now()}`, () => applyEdit(id, edit));
  return true;
}
