import "server-only";
import { execFile } from "node:child_process";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { run } from "./db";
import { newId } from "./ids";
import { UPLOADS, videoDir } from "./media";
import path from "./path";

const exec = promisify(execFile);
const MODEL = process.env.WHISPER_MODEL ?? path.join(process.cwd(), "models", "ggml-base.en.bin");
const WHISPER = process.env.WHISPER_BIN ?? "whisper-cli";

const MUSIC = /^[\s♪♫]*$|^[[(][^\])]*music[^\])]*[\])]$/i;
const SILENCE = /^\[(BLANK_AUDIO|SILENCE|NO SPEECH)\]$/i;
const TAG = /^[[(]\s*([^\])]+?)\s*[\])]$/;

const RUDE = /\b(\w*fuck\w*|\w*shit\w*|bitch(es)?|bastards?|assholes?|cunts?|dickheads?|piss(ed)?|sluts?|whores?)\b/gi;

const secs = (t: string) => t.split(":").reduce((total, n) => total * 60 + Number(n), 0);

export function tidy(vtt: string) {
  const cues: { start: string; end: string; text: string }[] = [];
  for (const block of vtt.split(/\n\s*\n/)) {
    const time = block.match(/(\S+) --> (\S+)/);
    if (!time) continue;
    const raw = block.slice(block.indexOf(time[0]) + time[0].length).trim();
    if (!raw || SILENCE.test(raw)) continue;
    const tag = raw.match(TAG)?.[1];
    const text = MUSIC.test(raw) ? "[Music]" : tag ? `[${tag[0].toUpperCase()}${tag.slice(1).toLowerCase()}]` : raw;
    const last = cues.at(-1);
    if (text.startsWith("[") && last?.text === text && secs(time[1]) - secs(last.end) <= 2) last.end = time[2];
    else cues.push({ start: time[1], end: time[2], text });
  }
  return cues;
}

export async function autoCaptions(id: string) {
  const { rows } = await run("select c.mask_captions, exists (select 1 from captions where video_id = v.id and auto = 1) done from videos v join channels c on c.id = v.channel_id where v.id = ?", [id]);
  if (!rows[0] || rows[0].done || !(await access(MODEL).then(() => true, () => false))) return false;
  const dir = videoDir(id);
  const master = await readFile(path.join(dir, "hls", "master.m3u8"), "utf8").catch(() => "");
  const lowest = master
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .at(-1);
  if (!lowest) return false;
  await mkdir(path.join(dir, "captions"), { recursive: true });
  const wav = path.join(dir, "asr.wav");
  const out = path.join(dir, "captions", "a.en");
  try {
    await exec("ffmpeg", ["-nostdin", "-loglevel", "error", "-y", "-allowed_extensions", "ALL", "-i", path.join(dir, "hls", lowest), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav]);
    await exec(WHISPER, ["-m", MODEL, "-f", wav, "-l", "en", "-ovtt", "-of", out, "-ml", "60", "-sow", "-np", "-t", "4"], { maxBuffer: 64 * 1024 * 1024 });
  } finally {
    await rm(wav, { force: true });
  }
  const cues = tidy(await readFile(/*turbopackIgnore: true*/ `${out}.vtt`, "utf8").catch(() => ""));
  if (!cues.length) {
    await rm(`${out}.vtt`, { force: true });
    return false;
  }
  const clean = (text: string) => (rows[0].mask_captions ? text.replace(RUDE, "[ __ ]") : text);
  await writeFile(`${out}.vtt`, `WEBVTT\n\n${cues.map((c) => `${c.start} --> ${c.end}\n${clean(c.text)}`).join("\n\n")}\n`);
  await run("insert into captions (id, video_id, lang, label, path, auto, created_at) values (?, ?, 'a.en', 'English (auto-generated)', ?, 1, ?)", [
    newId(),
    id,
    path.relative(UPLOADS, `${out}.vtt`),
    Date.now(),
  ]);
  return true;
}
