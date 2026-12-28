"use server";

import { refresh } from "next/cache";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { DENIED } from "../access";
import { type Cue, parseCues, writeCues } from "../cues";
import { batch, run } from "../db";
import { editorVideo } from "../editorData";
import { isLanguage, languageName } from "../languages";
import { UPLOADS, videoDir } from "../media";
import { studioVideo } from "../studio";

async function find(videoId: string, lang: string) {
  const video = await studioVideo(videoId, "subtitles");
  if (!video || !isLanguage(lang)) return null;
  const file = (name: string) => path.join(videoDir(videoId), "captions", `${name}.vtt`);
  return { video, published: file(lang), draft: file(`.${lang}`) };
}

const saved = (videoId: string, lang: string, file: string, draft: boolean) => {
  const [where, now] = [path.relative(UPLOADS, file), Date.now()];
  return draft
    ? { sql: "insert or replace into caption_drafts (video_id, lang, path, updated_at) values (?, ?, ?, ?)", args: [videoId, lang, where, now] }
    : { sql: "insert or replace into captions (id, video_id, lang, label, path, auto, created_at) values (?, ?, ?, ?, ?, 0, ?)", args: [`${videoId}-${lang}`, videoId, lang, languageName(lang), where, now] };
};
const noTrack = (videoId: string, lang: string) => ({ sql: "delete from captions where video_id = ? and lang = ? and auto = 0", args: [videoId, lang] });
const noDraft = (videoId: string, lang: string) => ({ sql: "delete from caption_drafts where video_id = ? and lang = ?", args: [videoId, lang] });

export async function loadCues(videoId: string, lang: string) {
  const found = await find(videoId, lang);
  if (!found) return null;
  const own = found.video.language as string | null;
  const { rows } = await run(
    `select 0 rank, lang, path from caption_drafts where video_id = ?1 and lang in (?2, ?3)
     union all select 1 + auto, replace(lang, 'a.', ''), path from captions where video_id = ?1 and lang in (?2, ?3, 'a.' || ?3) order by rank`,
    [videoId, lang, own ?? lang],
  );
  const read = async (row: (typeof rows)[number] | undefined) => (row ? parseCues(await readFile(path.join(UPLOADS, row.path as string), "utf8").catch(() => "")) : []);
  const mine = rows.find((r) => r.lang === lang);
  const heard = rows.find((r) => r.lang === own && Number(r.rank) > (own === lang ? 1 : 0));
  const [cues, source] = await Promise.all([read(mine), read(heard)]);
  return { lang, name: languageName(lang), own: lang === own, cues, source, auto: mine?.rank === 2, draft: mine?.rank === 0, video: editorVideo(found.video) };
}

export async function saveCues(videoId: string, lang: string, cues: Cue[], draft: boolean) {
  const found = await find(videoId, lang);
  if (!found) return { error: DENIED };
  // The duration isn't known yet while an upload is processing.
  const duration = Number(found.video.duration) || Infinity;
  const time = (n: unknown) => Math.max(0, Math.min(duration, Number(n) || 0));
  const clean = cues
    .map((c) => ({ start: time(c.start), end: time(c.end), text: String(c.text).trim().slice(0, 500) }))
    .filter((c) => c.text && c.end > c.start)
    .sort((a, b) => a.start - b.start)
    .slice(0, 5000);
  if (!clean.length) return { error: "Add at least one subtitle" };
  const file = draft ? found.draft : found.published;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, writeCues(clean));
  await batch([saved(videoId, lang, file, draft), ...(draft ? [] : [noDraft(videoId, lang)])]);
  if (!draft) await rm(found.draft, { force: true });
  refresh();
  return { ok: true as const };
}

export async function publishSubtitles(videoId: string, lang: string, on: boolean) {
  const found = await find(videoId, lang);
  if (!found) return { error: DENIED };
  const [from, to] = on ? [found.draft, found.published] : [found.published, found.draft];
  // A draft that is already there is newer than the published text.
  if (!on && (await stat(to).catch(() => null))) await rm(from);
  else await rename(from, to);
  await batch([on ? noDraft(videoId, lang) : noTrack(videoId, lang), saved(videoId, lang, to, !on)]);
  refresh();
  return { ok: true as const };
}

export async function deleteSubtitles(videoId: string, lang: string) {
  const found = await find(videoId, lang);
  if (!found) return { error: DENIED };
  await batch([noTrack(videoId, lang), noDraft(videoId, lang)]);
  await Promise.all([found.published, found.draft].map((f) => rm(f, { force: true })));
  refresh();
  return { ok: true as const };
}
