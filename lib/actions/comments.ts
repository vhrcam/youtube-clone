"use server";

import { addComment, commentPath, commentReplies, deleteComment, editComment, heartComment, pinComment, reactToComment, threadComments, type CommentSort, type Target } from "../comments";
import { getPost } from "../posts";
import { viewer, type Viewer } from "../session";
import { getVideo } from "../videos";

const reader = (me: Viewer | null) => ({ userId: me?.id ?? null, channelId: me?.channel?.id ?? null });

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

async function open(target: Target, userId: string | null) {
  if (typeof target?.id !== "string") return false;
  if (target.kind === "post") return Boolean(await getPost(target.id, userId));
  if (target.kind !== "video") return false;
  const video = await getVideo(target.id, userId);
  return video?.status === "ready" && video.commentsMode !== "off";
}

export async function loadComments(target: Target, sort: CommentSort, cursor: string | null, linked: string | null = null) {
  const user = await viewer();
  if (!(await open(target, user?.id ?? null))) return { items: [], next: null, highlight: [] };
  const clean = { kind: target.kind, id: target.id };
  const [page, highlight] = await Promise.all([
    threadComments(clean, reader(user), { sort: sort === "newest" ? "newest" : "top", cursor }),
    typeof linked === "string" && !cursor ? commentPath(clean, linked, reader(user)) : [],
  ]);
  return { ...page, highlight };
}

export async function loadReplies(commentId: string, cursor: string | null) {
  return commentReplies(commentId, reader(await viewer()), cursor);
}

export async function postComment(target: Target, text: string, parentId: string | null) {
  const user = await me();
  if (!user.channel) return { needsChannel: true as const };
  if (!(await open(target, user.id))) return null;
  const item = await addComment(user.channel, user.id, { kind: target.kind, id: target.id }, text, parentId);
  return item && { item };
}

export async function updateComment(commentId: string, text: string) {
  return editComment((await me()).id, commentId, text);
}

export async function removeComment(commentId: string) {
  const user = await me();
  return deleteComment(user.id, commentId, user.channel?.id ?? null);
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
