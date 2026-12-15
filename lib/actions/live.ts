"use server";

import { CATEGORIES } from "../categories";
import { endStream, liveVideo, startStream } from "../livestream";
import { viewer } from "../session";

export async function goLive(form: FormData): Promise<{ error: string } | { id: string }> {
  const me = await viewer();
  if (!me?.channel) return { error: "Create a channel to go live" };
  const title = String(form.get("title") ?? "").trim().slice(0, 100);
  if (!title) return { error: "Add a title for your stream" };
  const description = String(form.get("description") ?? "").slice(0, 5000);
  const file = form.get("snapshot");
  const snapshot = file instanceof File && file.size ? Buffer.from(await file.arrayBuffer()) : null;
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
