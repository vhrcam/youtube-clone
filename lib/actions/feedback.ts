"use server";

import { run } from "../db";
import { newId } from "../ids";
import { viewer } from "../session";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user.id;
}

export async function notInterested(videoId: string) {
  await run("insert or ignore into not_interested (user_id, video_id, created_at) values (?, ?, ?)", [await me(), videoId, Date.now()]);
}

export async function undoNotInterested(videoId: string) {
  await run("delete from not_interested where user_id = ? and video_id = ?", [await me(), videoId]);
}

export async function notInterestedReason(videoId: string, reasons: string[]) {
  const allowed = reasons.filter((r) => r === "watched" || r === "dislike");
  await run("update not_interested set reason = ? where user_id = ? and video_id = ?", [allowed.join(",") || null, await me(), videoId]);
}

export async function dismissPost(postId: string, on = true) {
  if (on) await run("insert or ignore into dismissed_posts (user_id, post_id, created_at) values (?, ?, ?)", [await me(), postId, Date.now()]);
  else await run("delete from dismissed_posts where user_id = ? and post_id = ?", [await me(), postId]);
}

export async function hideChannel(channelId: string) {
  await run("insert or ignore into hidden_channels (user_id, channel_id, created_at) values (?, ?, ?)", [await me(), channelId, Date.now()]);
}

export async function undoHideChannel(channelId: string) {
  await run("delete from hidden_channels where user_id = ? and channel_id = ?", [await me(), channelId]);
}

export async function sendFeedback(text: string, page: string) {
  const body = text.trim().slice(0, 5000);
  if (!body) return { error: "Describe your feedback" };
  const user = await viewer();
  await run("insert into feedback (id, user_id, text, page, created_at) values (?, ?, ?, ?, ?)", [newId(), user?.id ?? null, body, page.slice(0, 500), Date.now()]);
  return { ok: true as const };
}
