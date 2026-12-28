"use server";

import { refresh } from "next/cache";
import { DENIED } from "../access";
import { removeDub } from "../audioTracks";
import { run } from "../db";
import { isLanguage, languageName } from "../languages";
import { studioVideo } from "../studio";
import { indexVideo } from "../videos";

const dropEmpty = (videoId: string, lang: string) => run("delete from video_languages where video_id = ? and lang = ? and title is null and thumb is null and audio is null", [videoId, lang]);

export async function setVideoLanguage(videoId: string, lang: string) {
  if (!(await studioVideo(videoId)) || !isLanguage(lang)) return { error: DENIED };
  const { rows } = await run("select 1 from video_languages where video_id = ? and lang = ?", [videoId, lang]);
  if (rows.length) return { error: `Delete the ${languageName(lang)} translation before you make it the video language` };
  await run("update videos set language = ? where id = ?", [lang, videoId]);
  refresh();
  return { ok: true as const };
}

export async function saveTranslation(videoId: string, lang: string, form: FormData) {
  const video = await studioVideo(videoId);
  if (!video?.language || !isLanguage(lang) || lang === video.language) return { error: DENIED };
  const title = String(form.get("title") ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  const description = String(form.get("description") ?? "").trim().slice(0, 5000);
  if (!title && description) return { error: "Add a title" };
  await run(
    `insert into video_languages (video_id, lang, title, description, updated_at) values (?, ?, ?, ?, ?)
     on conflict (video_id, lang) do update set title = excluded.title, description = excluded.description, updated_at = excluded.updated_at`,
    [videoId, lang, title || null, title ? description : null, Date.now()],
  );
  await dropEmpty(videoId, lang);
  await indexVideo(videoId);
  refresh();
  return { ok: true as const };
}

export async function publishDub(videoId: string, lang: string, on: boolean) {
  if (!(await studioVideo(videoId))) return { error: DENIED };
  await run("update video_languages set audio = ?, updated_at = ? where video_id = ? and lang = ? and audio is not null", [on ? "published" : "unpublished", Date.now(), videoId, lang]);
  refresh();
  return { ok: true as const };
}

export async function deleteDub(videoId: string, lang: string) {
  if (!(await studioVideo(videoId)) || !isLanguage(lang)) return { error: DENIED };
  await removeDub(videoId, lang);
  await dropEmpty(videoId, lang);
  refresh();
  return { ok: true as const };
}
