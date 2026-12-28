"use server";

import { access, DENIED } from "../access";
import type { CommentFilters } from "../commentFilters";
import { deleteComment, heartComment, pinComment, reactToComment, replyAsCreator, setCommentStatus } from "../comments";
import { COMMUNITY, type Role, setPerson } from "../community";
import { placeholders, run } from "../db";
import { viewerPosts } from "../posts";
import { channelMentions, studioComment, studioComments, studioReplies } from "../studioComments";

export type CommentAction = "approve" | "hold" | "remove" | "delete" | "heart" | "unheart" | "pin" | "unpin";

const MOST = 100;
const STATUS = { approve: "published", hold: "held", remove: "removed" } as const;

async function team(ability: "view" | "edit") {
  const me = await access(ability);
  if (!me) throw new Error(DENIED);
  return { id: me.id, channelId: me.channel.id, channel: me.channel };
}

export async function moreComments(filters: CommentFilters, cursor: string) {
  return studioComments(await team("view"), filters, cursor);
}

export async function morePosts(status: "published" | "held", cursor: string) {
  const me = await team("view");
  return viewerPosts(me.channelId, status, me.id, cursor);
}

export async function moreMentions(cursor: string) {
  return channelMentions((await team("view")).channel, cursor);
}

export async function commentThread(commentId: string) {
  return studioReplies(await team("view"), commentId);
}

export async function moderate(ids: string[], action: CommentAction) {
  const me = await team("edit");
  for (const id of ids.slice(0, MOST)) {
    if (action === "approve" || action === "hold" || action === "remove") await setCommentStatus(me.channelId, id, STATUS[action]);
    else if (action === "delete") await deleteComment({ userId: me.id, channelId: me.channelId }, id);
    else if (action === "pin" || action === "unpin") await pinComment(me.channelId, id, action === "pin");
    else await heartComment(me.channelId, id, action === "heart");
  }
}

export async function reactAsCreator(commentId: string, value: 1 | -1 | 0) {
  await reactToComment((await team("edit")).id, commentId, value);
}

export async function replyToComment(commentId: string, text: string) {
  const me = await team("edit");
  const sent = await replyAsCreator(me.channel, me.id, commentId, text.trim().slice(0, 10000));
  return sent && studioComment(me, sent.id);
}

export async function setAuthors(commentIds: string[], role: Role) {
  const { channelId } = await team("edit");
  const ids = commentIds.slice(0, MOST);
  const { rows } = await run(
    `select distinct c.channel_id author from comments c left join videos v on v.id = c.video_id left join posts p on p.id = c.post_id
     where c.id in (${placeholders(ids.length)}) and ${COMMUNITY} = ?`,
    [...ids, channelId],
  );
  for (const r of rows) await setPerson(channelId, r.author as string, role, true);
}
