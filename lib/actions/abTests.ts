"use server";

import { abReport, applyOption, cantTest, copyThumb, createTest, stopTest } from "../abStudio";
import type { AbKind, AbOption } from "../abTests";
import { locked } from "../features";
import { readThumbnail, videoDir } from "../media";
import { studioVideo } from "../studio";
import { writeThumbnail } from "../transcode";

async function mine(videoId: string) {
  const video = await studioVideo(String(videoId));
  if (!video) throw new Error("Video not found");
  return video;
}

export async function startAbTest(videoId: string, form: FormData) {
  const video = await mine(videoId);
  const lock = await locked(video.channel_id as string, "tests");
  if (lock) return lock;
  const kind = String(form.get("kind")) as AbKind;
  const count = Number(form.get("count"));
  if (!["title", "thumbnail", "both", "dynamic"].includes(kind) || ![2, 3].includes(count)) return { error: "Add at least 2 options to compare" };
  const blocked = cantTest(video);
  if (blocked) return { error: blocked };
  const current = await abReport(videoId);
  if (current && current.endedAt == null) return { error: "This video already has an experiment" };
  const options: (AbOption & { save?: (name: string) => Promise<void> })[] = [];
  for (let i = 0; i < count; i++) {
    const text = String(form.get(`title${i}`) ?? "").trim().slice(0, 100);
    const title = kind === "thumbnail" || (kind === "dynamic" && !text) ? null : text;
    if (title === "") return { error: "Every option needs a title" };
    if (title && /[<>]/.test(title)) return { error: "Titles can't contain < or >" };
    const thumb = kind === "title" ? null : (form.get(`thumb${i}`) ?? "");
    if (thumb === null) options.push({ title, thumb });
    else if (typeof thumb === "string") {
      if (!/^(auto[123]|custom)$/.test(thumb)) return { error: "Every option needs a thumbnail" };
      options.push({ title, thumb, save: (name) => copyThumb(videoId, thumb, name) });
    } else {
      const file = await readThumbnail(thumb);
      if ("error" in file) return file;
      options.push({ title, thumb: "custom", save: (name) => writeThumbnail(file.image, videoDir(videoId), name, false) });
    }
  }
  if (kind === "title" && new Set(options.map((o) => o.title)).size < count) return { error: "Use a different title for each option" };
  await createTest(videoId, kind, options);
  return { test: await abReport(videoId) };
}

export async function stopAbTest(videoId: string) {
  await mine(videoId);
  await stopTest(videoId);
  return abReport(videoId);
}

export async function chooseAbOption(videoId: string, option: number) {
  await mine(videoId);
  await applyOption(videoId, Number(option));
  return abReport(videoId);
}
