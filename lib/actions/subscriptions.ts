"use server";

import type { InStatement } from "@libsql/client";
import { headers } from "next/headers";
import { batch, run } from "../db";
import { viewer } from "../session";
import type { Notify } from "../subscriptions";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in to subscribe");
  return user;
}

// Counts someone joining or leaving for today and for the video or post they were on.
async function counted(channelId: string, column: "gained" | "lost"): Promise<InStatement> {
  const from = (await headers()).get("referer");
  const { pathname, searchParams } = new URL(from && URL.canParse(from) ? from : "http://x");
  const [, kind, id = null] = pathname.split("/");
  const video = kind === "watch" ? searchParams.get("v") : ["shorts", "live", "embed"].includes(kind) ? id : null;
  return {
    sql: `insert into subscriber_days (channel_id, day, page, ${column})
          values (?, ?, coalesce((select id from videos where id = ? and channel_id = ?), (select 'post:' || id from posts where id = ? and channel_id = ?), ''), 1)
          on conflict (channel_id, day, page) do update set ${column} = ${column} + 1`,
    args: [channelId, new Date().setHours(0, 0, 0, 0), video, channelId, kind === "post" ? id : null, channelId],
  };
}

export async function subscribe(channelId: string): Promise<Notify> {
  const user = await me();
  if (user.channel?.id === channelId) throw new Error("You can't subscribe to your own channel");
  const { rows } = await run("select 1 from subscriptions where user_id = ? and channel_id = ?", [user.id, channelId]);
  if (!rows.length) {
    await batch([
      { sql: "insert into subscriptions (user_id, channel_id, notify, created_at) values (?, ?, 'personalized', ?)", args: [user.id, channelId, Date.now()] },
      { sql: "update channels set subscriber_count = subscriber_count + 1 where id = ?", args: [channelId] },
      await counted(channelId, "gained"),
    ]);
  }
  return "personalized";
}

export async function unsubscribe(channelId: string) {
  const user = await me();
  const { rowsAffected } = await run("delete from subscriptions where user_id = ? and channel_id = ?", [user.id, channelId]);
  if (rowsAffected) await batch([{ sql: "update channels set subscriber_count = max(0, subscriber_count - 1) where id = ?", args: [channelId] }, await counted(channelId, "lost")]);
}

export async function setNotify(channelId: string, notify: Notify) {
  if (!["all", "personalized", "none"].includes(notify)) return;
  const user = await me();
  await run("update subscriptions set notify = ? where user_id = ? and channel_id = ?", [notify, user.id, channelId]);
}
