"use server";

import { CATEGORIES } from "../categories";
import { run } from "../db";
import { endStream, liveVideo, scheduleStream, startScheduledStream, startStream } from "../livestream";
import { viewer } from "../session";

const snapshotOf = async (form: FormData) => {
  const file = form.get("snapshot");
  return file instanceof File && file.size ? Buffer.from(await file.arrayBuffer()) : null;
};

export async function scheduleLive(form: FormData): Promise<{ error: string } | { id: string }> {
  const me = await viewer();
  if (!me?.channel) return { error: "Create a channel to go live" };
  const title = String(form.get("title") ?? "").trim().slice(0, 100);
  if (!title) return { error: "Add a title for your stream" };
  const at = Number(form.get("at"));
  if (!Number.isFinite(at) || at < Date.now() + 60_000) return { error: "Pick a time in the future" };
  if (at > Date.now() + 365 * 86_400_000) return { error: "Pick a time within the next year" };
  const category = String(form.get("category") ?? "");
  return { id: await scheduleStream(me.channel.id, title, String(form.get("description") ?? "").slice(0, 5000), at, CATEGORIES.includes(category) ? category : "People & Blogs") };
}

export async function goLiveScheduled(id: string, form: FormData): Promise<{ error: string } | { id: string }> {
  const me = await viewer();
  const video = await liveVideo(id);
  if (!me || !video || video.user_id !== me.id) return { error: "Not your stream" };
  if (!(await startScheduledStream(id, await snapshotOf(form)))) return { error: "This stream already started" };
  return { id };
}

export async function deleteScheduled(id: string) {
  const me = await viewer();
  const video = await liveVideo(id);
  if (!me || !video || video.user_id !== me.id || video.live !== "upcoming") return { error: "Not your stream" };
  await run("delete from videos_fts where id = ?", [id]);
  await run("delete from videos where id = ?", [id]);
  return { ok: true as const };
}

export async function goLive(form: FormData): Promise<{ error: string } | { id: string }> {
  const me = await viewer();
  if (!me?.channel) return { error: "Create a channel to go live" };
  const title = String(form.get("title") ?? "").trim().slice(0, 100);
  if (!title) return { error: "Add a title for your stream" };
  const description = String(form.get("description") ?? "").slice(0, 5000);
  const snapshot = await snapshotOf(form);
  const category = String(form.get("category") ?? "");
  return { id: await startStream(me.channel.id, title, description, snapshot, CATEGORIES.includes(category) ? category : "People & Blogs") };
}

export async function endLive(id: string) {
  const me = await viewer();
  const video = await liveVideo(id);
  if (!me || !video || video.user_id !== me.id) return { error: "Not your stream" };
  await endStream(id);
  return { ok: true as const };
}
