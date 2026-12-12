"use server";

import { batch, run } from "../db";
import { viewer } from "../session";
import type { Notify } from "../subscriptions";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in to subscribe");
  return user;
}

export async function subscribe(channelId: string): Promise<Notify> {
  const user = await me();
  if (user.channel?.id === channelId) throw new Error("You can't subscribe to your own channel");
  const { rows } = await run("select 1 from subscriptions where user_id = ? and channel_id = ?", [user.id, channelId]);
  if (!rows.length) {
    await batch([
      { sql: "insert into subscriptions (user_id, channel_id, notify, created_at) values (?, ?, 'personalized', ?)", args: [user.id, channelId, Date.now()] },
      { sql: "update channels set subscriber_count = subscriber_count + 1 where id = ?", args: [channelId] },
    ]);
  }
  return "personalized";
}

export async function unsubscribe(channelId: string) {
  const user = await me();
  const { rowsAffected } = await run("delete from subscriptions where user_id = ? and channel_id = ?", [user.id, channelId]);
  if (rowsAffected) await run("update channels set subscriber_count = max(0, subscriber_count - 1) where id = ?", [channelId]);
}

export async function setNotify(channelId: string, notify: Notify) {
  if (!["all", "personalized", "none"].includes(notify)) return;
  const user = await me();
  await run("update subscriptions set notify = ? where user_id = ? and channel_id = ?", [notify, user.id, channelId]);
}
