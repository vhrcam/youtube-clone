import "server-only";
import { cache } from "react";
import { run } from "./db";
import { type Ability, can } from "./roles";
import { viewer } from "./session";

export const DENIED = "You don't have permission to do that";

export async function access(ability: Ability) {
  const me = await viewer();
  return me?.studio && can(me.studio.role, ability) ? { ...me, ...me.studio } : null;
}

export const channelsOf = cache(async (userId: string | null | undefined) => {
  if (!userId) return new Set<string>();
  const { rows } = await run("select id from channels where user_id = ?1 union select channel_id from channel_members where user_id = ?1 and accepted_at is not null", [userId]);
  return new Set(rows.map((r) => r.id as string));
});

export const sharedWith = cache(async (videoId: string, userId: string | null | undefined) => {
  if (!userId) return false;
  const { rows } = await run("select 1 from video_shares s join users u on lower(u.email) = s.email where s.video_id = ? and u.id = ?", [videoId, userId]);
  return rows.length > 0;
});
