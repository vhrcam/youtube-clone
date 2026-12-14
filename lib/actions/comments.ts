"use server";

import { addComment, commentReplies, deleteComment, editComment, heartComment, pinComment, reactToComment, videoComments, type CommentSort } from "../comments";
import { viewer, type Viewer } from "../session";
import { getVideo } from "../videos";

const reader = (me: Viewer | null) => ({ userId: me?.id ?? null, channelId: me?.channel?.id ?? null });

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

export async function loadComments(videoId: string, sort: CommentSort, cursor: string | null) {
  const user = await viewer();
  const video = await getVideo(videoId, user?.id);
  if (video?.status !== "ready" || video.commentsMode === "off") return { items: [], next: null };
  return videoComments(videoId, reader(user), { sort: sort === "newest" ? "newest" : "top", cursor });
}

export async function loadReplies(commentId: string, cursor: string | null) {
  return commentReplies(commentId, reader(await viewer()), cursor);
}

export async function postComment(videoId: string, text: string, parentId: string | null) {
  const user = await me();
  if (!user.channel) return { needsChannel: true as const };
  const video = await getVideo(videoId, user.id);
  if (video?.status !== "ready") return null;
  const item = await addComment(user.channel, user.id, videoId, text, parentId);
  return item && { item };
}

export async function updateComment(commentId: string, text: string) {
  return editComment((await me()).id, commentId, text);
}

export async function removeComment(commentId: string) {
  return deleteComment((await me()).id, commentId);
}

export async function reactComment(commentId: string, value: 1 | -1 | 0) {
  if (value !== 1 && value !== -1 && value !== 0) return;
  await reactToComment((await me()).id, commentId, value);
}

export async function heart(commentId: string, on: boolean) {
  return heartComment((await me()).id, commentId, on);
}

export async function pin(commentId: string, on: boolean) {
  return pinComment((await me()).id, commentId, on);
}
