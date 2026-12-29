"use server";

import { run } from "../db";
import { newId } from "../ids";
import { viewer } from "../session";

export async function submitReport(target: { videoId?: string; channelId?: string; commentId?: string; postId?: string; chatId?: string }, reason: string, details: string) {
  const me = await viewer();
  if (!me) return { error: "Sign in to report" };
  if (!Object.values(target).some(Boolean)) return { error: "Nothing to report" };
  const text = `${reason.slice(0, 100)}${details.trim() ? `: ${details.trim().slice(0, 500)}` : ""}`;
  await run("insert into reports (id, user_id, video_id, comment_id, channel_id, post_id, chat_id, reason, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
    newId(),
    me.id,
    target.videoId ?? null,
    target.commentId ?? null,
    target.channelId ?? null,
    target.postId ?? null,
    target.chatId ?? null,
    text,
    Date.now(),
  ]);
  return { ok: true as const };
}
