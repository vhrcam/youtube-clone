"use server";

import { access, DENIED } from "../access";
import { deleteComment, heartComment, replyAsCreator, setCommentStatus } from "../comments";

async function editor() {
  const me = await access("edit");
  if (!me) throw new Error(DENIED);
  return me;
}

export async function moderate(commentId: string, action: "approve" | "remove" | "heart" | "unheart" | "delete") {
  const { id: userId, channel } = await editor();
  if (action === "approve") return setCommentStatus(channel.id, commentId, "published");
  if (action === "remove") return setCommentStatus(channel.id, commentId, "removed");
  if (action === "heart" || action === "unheart") return heartComment(channel.id, commentId, action === "heart");
  return deleteComment({ userId, channelId: channel.id }, commentId);
}

export async function replyToComment(commentId: string, text: string) {
  const me = await editor();
  return Boolean(await replyAsCreator(me.channel, me.id, commentId, text.trim().slice(0, 10000)));
}
