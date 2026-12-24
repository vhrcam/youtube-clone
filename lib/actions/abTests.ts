"use server";

import { abReport, applyOption, cantTest, copyThumb, createTest, endTest } from "../abStudio";
import type { AbKind, AbOption } from "../abTests";
import { videoDir } from "../media";
import { viewer } from "../session";
import { ownedVideo } from "../studio";
import { writeThumbnail } from "../transcode";

async function mine(videoId: string) {
  const me = await viewer();
  const video = me && (await ownedVideo(String(videoId), me.id));
  if (!video) throw new Error("Video not found");
  return video;
}

export async function startAbTest(videoId: string, form: FormData) {
  const video = await mine(videoId);
  const kind = String(form.get("kind")) as AbKind;
  const count = Number(form.get("count"));
  if (!["title", "thumbnail", "both"].includes(kind) || ![2, 3].includes(count)) return { error: "Add at least 2 options to compare" };
  const blocked = cantTest(video);
  if (blocked) return { error: blocked };
  const current = await abReport(videoId);
  if (current && current.endedAt == null) return { error: "This video already has an A/B test" };
  const options: (AbOption & { save?: (name: string) => Promise<void> })[] = [];
  for (let i = 0; i < count; i++) {
    const title = kind === "thumbnail" ? null : String(form.get(`title${i}`) ?? "").trim().slice(0, 100);
    if (title === "") return { error: "Every option needs a title" };
    if (title && /[<>]/.test(title)) return { error: "Titles can't contain < or >" };
    const thumb = kind === "title" ? null : (form.get(`thumb${i}`) ?? "");
    if (thumb === null) options.push({ title, thumb });
    else if (typeof thumb === "string") {
      if (!/^(auto[123]|custom)$/.test(thumb)) return { error: "Every option needs a thumbnail" };
      options.push({ title, thumb, save: (name) => copyThumb(videoId, thumb, name) });
    } else {
      if (!/^image\/(jpeg|png|gif|webp)$/.test(thumb.type)) return { error: "Choose a JPG, PNG or GIF image" };
      if (thumb.size > 2 * 1024 * 1024) return { error: "Thumbnails can be up to 2 MB" };
      const bytes = Buffer.from(await thumb.arrayBuffer());
      options.push({ title, thumb: "custom", save: (name) => writeThumbnail(bytes, videoDir(videoId), name, false) });
    }
  }
  if (kind === "title" && new Set(options.map((o) => o.title)).size < count) return { error: "Use a different title for each option" };
  await createTest(videoId, kind, options);
  return { test: await abReport(videoId) };
}

export async function stopAbTest(videoId: string) {
  await mine(videoId);
  await endTest(videoId, "stopped");
  return abReport(videoId);
}

export async function chooseAbOption(videoId: string, option: number) {
  await mine(videoId);
  await applyOption(videoId, Number(option));
  return abReport(videoId);
}
