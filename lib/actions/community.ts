"use server";

import { COMMENTED, COMMUNITY, isModerator, setPerson } from "../community";
import { run } from "../db";
import { viewer } from "../session";

export async function hideCommentAuthor(commentId: string, hide = true) {
  const me = await viewer();
  if (!me?.channel) return { error: "Sign in to do that" };
  const { rows } = await run(
    `select c.channel_id author, ${COMMUNITY} owner from comments c ${COMMENTED} where c.id = ?`,
    [commentId],
  );
  const r = rows[0];
  if (!r?.owner) return { error: "This comment isn't available" };
  if (!(await isModerator(r.owner as string, me.channel.id))) return { error: "Only the channel and its moderators can do that" };
  await setPerson(r.owner as string, r.author as string, "hidden", hide);
  return { ok: true as const };
}

export async function canModerate(channelId: string) {
  const me = await viewer();
  return isModerator(channelId, me?.channel?.id);
}
