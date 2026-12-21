"use server";

import { refresh } from "next/cache";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { run } from "../db";
import { languageName } from "../languages";
import { UPLOADS, videoDir } from "../media";
import { viewer } from "../session";
import { ownedVideo } from "../studio";

export type Cue = { start: number; end: number; text: string };

const seconds = (t: string) => t.split(":").reduce((total, n) => total * 60 + Number(n), 0);

const stamp = (s: number) => {
  const ms = Math.round(s * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
};

async function owned(videoId: string) {
  const me = await viewer();
  const video = me && (await ownedVideo(videoId, me.id));
  if (!video) throw new Error("Video not found");
  return video;
}

export async function loadCues(videoId: string, lang: string) {
  const video = await owned(videoId);
  const { rows } = await run("select label, path, auto from captions where video_id = ? and lang = ?", [videoId, lang]);
  const track = rows[0];
  if (!track) return null;
  const text = await readFile(path.join(UPLOADS, track.path as string), "utf8").catch(() => "");
  const cues: Cue[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => l.includes("-->"));
    const m = at < 0 ? null : lines[at].match(/((?:\d+:)?\d{1,2}:\d{2}\.\d{3})\s+-->\s+((?:\d+:)?\d{1,2}:\d{2}\.\d{3})/);
    if (m) cues.push({ start: seconds(m[1]), end: seconds(m[2]), text: lines.slice(at + 1).join("\n").trim() });
  }
  return { cues, label: track.label as string, auto: Boolean(track.auto), duration: Number(video.duration), hls: `/stream/${videoId}/master.m3u8` };
}

export async function saveCues(videoId: string, lang: string, cues: Cue[]) {
  const video = await owned(videoId);
  const target = lang.startsWith("a.") ? lang.slice(2) : lang;
  if (!/^[a-z]{2,3}(-[a-z]+)?$/.test(target)) return { error: "Unknown language" };
  const duration = Number(video.duration);
  const clean = cues
    .map((c) => ({ start: Math.max(0, Math.min(duration, Number(c.start) || 0)), end: Math.max(0, Math.min(duration, Number(c.end) || 0)), text: String(c.text).trim().slice(0, 500) }))
    .filter((c) => c.text && c.end > c.start)
    .sort((a, b) => a.start - b.start)
    .slice(0, 3000);
  if (!clean.length) return { error: "Add at least one subtitle" };
  const dir = path.join(videoDir(videoId), "captions");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${target}.vtt`), `WEBVTT\n\n${clean.map((c) => `${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}`).join("\n\n")}\n`);
  await run("delete from captions where video_id = ? and lang = ? and auto = 0", [videoId, target]);
  await run("insert into captions (id, video_id, lang, label, path, auto, created_at) values (?, ?, ?, ?, ?, 0, ?)", [
    `${videoId}-${target}`,
    videoId,
    target,
    languageName(target),
    `videos/${videoId}/captions/${target}.vtt`,
    Date.now(),
  ]);
  refresh();
  return { ok: true as const, lang: target, count: clean.length };
}
