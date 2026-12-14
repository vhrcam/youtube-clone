"use server";

import { deleteComment, heartComment, replyAsCreator, setCommentStatus } from "../comments";
import { viewer } from "../session";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user.id;
}

export async function moderate(commentId: string, action: "approve" | "remove" | "heart" | "unheart" | "delete") {
  const userId = await me();
  if (action === "approve") return setCommentStatus(userId, commentId, "published");
  if (action === "remove") return setCommentStatus(userId, commentId, "removed");
  if (action === "heart" || action === "unheart") return heartComment(userId, commentId, action === "heart");
  return deleteComment(userId, commentId);
}

export async function replyToComment(commentId: string, text: string) {
  const reply = await replyAsCreator(await me(), commentId, text.trim().slice(0, 10000));
  return Boolean(reply);
}
