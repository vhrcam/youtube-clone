"use server";

import { run } from "../db";
import { publish } from "../live";
import { viewer } from "../session";

export async function blockPerson(channelId: string, on = true) {
  const me = await viewer();
  if (!me) return { error: "Sign in to do that" };
  if (on) await run("insert or ignore into blocked_people (user_id, channel_id, created_at) select ?, id, ? from channels where id = ? and user_id != ?", [me.id, Date.now(), channelId, me.id]);
  else await run("delete from blocked_people where user_id = ? and channel_id = ?", [me.id, channelId]);
  const { rows } = await run("select user_id from channels where id = ?", [channelId]);
  for (const id of [me.id, rows[0]?.user_id]) publish(`blocks:${id}`, "changed", null);
  return { ok: true as const };
}
