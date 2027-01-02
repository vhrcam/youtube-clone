import "server-only";
import { access, copyFile, link, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { placeBreaks, videoAds } from "./adBreaks";
import { cutDubs, packageTracks } from "./audioTracks";
import { autoCaptions } from "./autocaptions";
import { findClaims } from "./claims";
import { scanCopyright } from "./copyright";
import { batch, run } from "./db";
import { blurAt, louder, lower, type Blur, type EditState, type Range, type Song } from "./editTypes";
import { MIN_DURATION } from "./endscreenLayout";
import { getCards, getEndScreen, saveCardsRow, saveEndScreenRow } from "./endscreens";
import { savedFaces } from "./faces";
import { audioFile, UPLOADS, videoDir } from "./media";
import path from "./path";
import { trackBox } from "./tracking";
import { ffmpeg, fingerprint, firstFrame, probe, render, runJob, type Probe } from "./transcode";

export type Edit = { keep: Range[] } | { blurs: Blur[] } | { songs: Song[]; mute: Range | null } | { build: (out: string) => Promise<unknown> };

const exists = (file: string) => access(file).then(() => true, () => false);

export async function editState(videoId: string): Promise<EditState> {
  const { rows } = await run("select edit_status, edit_progress from videos where id = ?", [videoId]);
  const status = rows[0]?.edit_status;
  return { status: status === "processing" || status === "failed" ? status : "idle", progress: Number(rows[0]?.edit_progress ?? 0) };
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

async function topStream(id: string) {
  const hls = path.join(videoDir(id), "hls");
  const master = await readFile(path.join(hls, "master.m3u8"), "utf8");
  return path.join(hls, master.split("\n").find((l) => l && !l.startsWith("#"))!);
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
  const target = path.join(dir, "original.mp4");
  await ffmpeg(["-y", "-v", "error", "-i", await topStream(id), "-c", "copy", "-movflags", "+faststart", target], 0, () => {});
  return target;
}

const OUTPUT = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"];
const args = (inputs: string[], graph: string, output: string[], out: string) => [
  "-y", "-v", "error", "-progress", "pipe:1", "-nostats",
  ...inputs.flatMap((file) => ["-i", file]),
  "-filter_complex", graph, ...output, out,
];

function cutArgs(source: string, keep: Range[], audio: boolean, out: string) {
  const graph = keep
    .map(([a, b], i) => `[0:v]trim=start=${a}:end=${b},setpts=PTS-STARTPTS[v${i}]${audio ? `;[0:a]atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS[a${i}]` : ""}`)
    .join(";");
  const parts = keep.map((_, i) => `[v${i}]${audio ? `[a${i}]` : ""}`).join("");
  const output = ["-map", "[v]", ...(audio ? ["-map", "[a]", "-c:a", "aac", "-b:a", "192k"] : []), ...OUTPUT];
  return args([source], `${graph};${parts}concat=n=${keep.length}:v=1:a=${audio ? 1 : 0}[v]${audio ? "[a]" : ""}`, output, out);
}

async function blurArgs(id: string, source: string, blurs: Blur[], info: Probe, late: number, stage: string, out: string) {
  const sharp = (await import("sharp")).default;
  const even = (n: number) => Math.round(n / 2) * 2;
  const masks: string[] = [];
  const moves: string[] = [];
  const faces = blurs.some((b) => b.face !== undefined) ? await savedFaces(id) : null;
  const chain = [`split=${blurs.length + 1}[base]${blurs.map((_, i) => `[s${i}]`).join("")}`];
  for (const [i, b] of blurs.entries()) {
    const [w, h] = [Math.max(8, even(info.width * b.box[2])), Math.max(8, even(info.height * b.box[3]))];
    const spot = ([x, y]: [number, number]) => [Math.min(info.width - w, Math.max(0, even(info.width * x))), Math.min(info.height - h, Math.max(0, even(info.height * y)))];
    const [x, y] = spot([b.box[0], b.box[1]]);
    const found = b.face !== undefined ? faces?.[b.face]?.moves : b.track ? await trackBox(id, info.width / info.height, b) : null;
    if (found) {
      let last = "";
      for (let t = b.start; t < b.end; t += 1 / 30) {
        const [nx, ny] = spot(blurAt(b, found, t));
        if (`${nx},${ny}` === last) continue;
        last = `${nx},${ny}`;
        moves.push(`${Math.max(0, t - late).toFixed(3)} crop@c${i} x ${nx}, crop@c${i} y ${ny}, overlay@o${i} x ${nx}, overlay@o${i} y ${ny};`);
      }
    }
    const when = `enable='between(t,${(b.start - late).toFixed(3)},${(b.end - late).toFixed(3)})'`;
    const soft = `[s${i}]crop@c${i}=${w}:${h}:${x}:${y},boxblur=${Math.max(1, Math.floor(Math.min(w, h) / 5))}:3:${when}`;
    if (b.shape === "oval") {
      const file = path.join(stage, `mask${i}.png`);
      const oval = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}"/><ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="#fff"/></svg>`;
      await sharp(Buffer.from(oval)).flatten().toColourspace("b-w").png().toFile(file);
      masks.push(file);
      chain.push(`${soft}[r${i}]`, `[r${i}][${masks.length}:v]alphamerge[b${i}]`);
    } else chain.push(`${soft}[b${i}]`);
    const next = i === blurs.length - 1 ? "[v]" : `[l${i}]`;
    chain.push(`${i ? `[l${i - 1}]` : "[base]"}[b${i}]overlay@o${i}=${x}:${y}:${when}${next}`);
  }
  const plan = path.join(stage, "moves.txt");
  if (moves.length) await writeFile(plan, moves.join("\n"));
  const output = ["-map", "[v]", ...(info.audio ? ["-map", "0:a", "-c:a", "copy"] : []), ...OUTPUT];
  return args([source, ...masks], `[0:v]${moves.length ? `sendcmd=f='${plan}',` : ""}${chain.join(";")}`, output, out);
}

function mixArgs(source: string, songs: Song[], mute: Range | null, info: Probe, out: string) {
  const turnDown = (level: number, from: number, to: number) => `volume=${level.toFixed(2)}:enable='between(t,${from},${to})'`;
  const quiet = [...(mute ? [turnDown(0, ...mute)] : []), ...songs.filter((s) => lower(s.mix) < 1).map((s) => turnDown(lower(s.mix), s.start, s.start + s.length))];
  const own = info.audio ? `[0:a]${quiet.join(",") || "anull"}[own]` : `anullsrc=r=48000:cl=stereo,atrim=duration=${info.duration}[own]`;
  const added = songs.map((s, i) => `[${i + 1}:a]atrim=start=${s.from}:duration=${s.length},asetpts=PTS-STARTPTS,volume=${louder(s.mix).toFixed(2)},adelay=${Math.round(s.start * 1000)}:all=1[s${i}]`);
  const mix = `[own]${songs.map((_, i) => `[s${i}]`).join("")}amix=inputs=${songs.length + 1}:duration=first:dropout_transition=0:normalize=0[a]`;
  return args([source, ...songs.map((s) => audioFile(s.track))], [own, ...added, mix].join(";"), ["-map", "0:v:0", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k"], out);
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

async function moveBreaks(id: string, keep: Range[]) {
  const { rows } = await run("select * from videos where id = ?", [id]);
  const { auto, manual } = videoAds(rows[0]);
  const moved = manual.filter((t) => keep.some(([a, b]) => t > a && t < b)).map((t) => Math.round(mapTime(t, keep) * 100) / 100);
  await run("update videos set ad_breaks = ? where id = ?", [JSON.stringify({ auto, at: [], manual: moved }), id]);
  if (auto) await placeBreaks(id);
}

async function moveElements(id: string, keep: Range[], before: number, after: number) {
  const moved = (t: number) => Math.round(Math.min(after - 1, mapTime(t, keep)) * 100) / 100;
  const fromEnd = (t: number) => Math.round((after - before + t) * 100) / 100;
  const [cards, elements, quizzes] = await Promise.all([getCards(id), getEndScreen(id), run("select id, at from video_quizzes where video_id = ?", [id])]);
  if (cards.length) await saveCardsRow(id, cards.map((c) => ({ ...c, at: moved(c.at) })));
  if (elements.length) await saveEndScreenRow(id, after < MIN_DURATION ? [] : elements.map((e) => ({ ...e, start: fromEnd(e.start), end: e.end && fromEnd(e.end) })));
  if (quizzes.rows.length) await batch(quizzes.rows.map((q) => ({ sql: "update video_quizzes set at = ? where id = ?", args: [moved(Number(q.at)), q.id as string] })));
}

async function redoCaptions(id: string) {
  const { rows } = await run("delete from captions where video_id = ? and auto = 1 returning path", [id]);
  await Promise.all(rows.map((r) => rm(path.join(UPLOADS, r.path as string), { force: true })));
  await autoCaptions(id).catch((e) => console.error(`auto captions ${id} failed:`, (e as Error).message));
}

async function applyEdit(id: string, edit: Edit) {
  const dir = videoDir(id);
  const version = `v${Date.now().toString(36)}`;
  const stage = path.join(dir, `stage-${version}`);
  const progress = (p: number) => run("update videos set edit_progress = ? where id = ?", [Math.min(99, Math.round(p)), id]).catch(() => {});
  try {
    for (const entry of await readdir(dir)) if (entry.startsWith("stage-")) await rm(path.join(dir, entry), { recursive: true, force: true });
    await mkdir(stage, { recursive: true });
    const edited = path.join(dir, "edited.mkv");
    const source = (await exists(edited)) ? edited : await originalSource(id);
    const before = await probe(source);
    const out = path.join(stage, "edited.mkv");
    const late = await firstFrame(await topStream(id));
    const parts = "keep" in edit ? edit.keep.map(([a, b]): Range => [Math.max(0, a - late), b > before.duration - 0.05 ? before.duration : b - late]) : [];
    if ("build" in edit) await edit.build(out);
    else {
      const work = "blurs" in edit ? await blurArgs(id, source, edit.blurs, before, late, stage, out) : "songs" in edit ? mixArgs(source, edit.songs, edit.mute, before, out) : cutArgs(source, parts, before.audio, out);
      const length = "keep" in edit ? edit.keep.reduce((sum, [a, b]) => sum + b - a, 0) : before.duration;
      await ffmpeg(work, length, (f) => progress(f * 40));
    }
    const { info, qualities, sheets, storyboard } = await render(out, stage, (p) => progress(40 + p * 0.6));
    const previous = /^(v[\w]+)\//m.exec(await readFile(path.join(dir, "hls", "master.m3u8"), "utf8").catch(() => ""))?.[1] ?? null;
    await rename(path.join(stage, "hls"), path.join(dir, "hls", version));
    const master = (await readFile(path.join(dir, "hls", version, "master.m3u8"), "utf8")).replace(/^(?!#)(\S+)$/gm, `${version}/$1`);
    await writeFile(path.join(dir, "hls", "master.next"), master);
    await rename(path.join(dir, "hls", "master.next"), path.join(dir, "hls", "master.m3u8"));
    const own = (await readdir(path.join(dir, "thumbs")).catch(() => [])).filter((f) => !f.startsWith("auto"));
    for (const file of own) await rename(path.join(dir, "thumbs", file), path.join(stage, "thumbs", file));
    for (const folder of ["sb", "thumbs"]) {
      await rm(path.join(dir, folder), { recursive: true, force: true });
      await rename(path.join(stage, folder), path.join(dir, folder));
    }
    if ("keep" in edit) await shiftCaptions(dir, edit.keep);
    await rename(out, edited);
    for (const entry of await readdir(path.join(dir, "hls"))) {
      const keepEntry = entry === "master.m3u8" || entry === version || (previous ? entry === previous : /^\d+p$/.test(entry));
      if (!keepEntry) await rm(path.join(dir, "hls", entry), { recursive: true, force: true });
    }
    await rm(stage, { recursive: true, force: true });
    await run(
      `update videos set duration = ?, width = ?, height = ?, qualities = ?, storyboard = ?, edit_status = null, edit_progress = 100,
         edited_at = ?, updated_at = ? where id = ?`,
      [info.duration, info.width, info.height, JSON.stringify(qualities), JSON.stringify({ ...storyboard, sheets }), Date.now(), Date.now(), id],
    );
    if ("keep" in edit) await Promise.all([moveBreaks(id, edit.keep), moveElements(id, edit.keep, before.duration, info.duration)]);
    if ("build" in edit) await redoCaptions(id);
    if ("songs" in edit) await batch(edit.songs.map((s) => ({ sql: "insert or replace into video_music (video_id, track_id, start, created_at) values (?, ?, ?, ?)", args: [id, s.track, s.start, Date.now()] })));
    await ("keep" in edit ? cutDubs(id, parts) : packageTracks(id)).catch((e) => console.error(`dubs ${id} failed:`, (e as Error).message));
    const lowest = Math.min(...qualities);
    await fingerprint(id, lowest, `${version}/${lowest}p`)
      .then(() => scanCopyright(id))
      .then(() => findClaims(id))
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

export async function startEdit(id: string, edit: Edit) {
  const { rows } = await run("update videos set edit_status = 'processing', edit_progress = 0 where id = ? and coalesce(edit_status, '') != 'processing' returning id", [id]);
  if (!rows.length) return false;
  runJob(`edit:${id}:${Date.now()}`, () => applyEdit(id, edit));
  return true;
}
