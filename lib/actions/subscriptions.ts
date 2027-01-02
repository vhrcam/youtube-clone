"use server";

import { headers } from "next/headers";
import { batch, run } from "../db";
import { viewer } from "../session";
import type { Notify } from "../subscriptions";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in to subscribe");
  return user;
}

// The video or post the viewer was on, which gets the credit for a new subscriber.
async function openPage() {
  const from = (await headers()).get("referer");
  if (!from || !URL.canParse(from)) return { video: null, post: null };
  const { pathname, searchParams } = new URL(from);
  const [, kind, id] = pathname.split("/");
  return { video: kind === "watch" ? searchParams.get("v") : ["shorts", "live", "embed"].includes(kind) ? id : null, post: kind === "post" ? id : null };
}

export async function subscribe(channelId: string): Promise<Notify> {
  const user = await me();
  if (user.channel?.id === channelId) throw new Error("You can't subscribe to your own channel");
  const { rows } = await run("select 1 from subscriptions where user_id = ? and channel_id = ?", [user.id, channelId]);
  if (!rows.length) {
    const { video, post } = await openPage();
    await batch([
      {
        sql: `insert into subscriptions (user_id, channel_id, notify, created_at, video_id, post_id)
              values (?, ?, 'personalized', ?, (select id from videos where id = ? and channel_id = ?), (select id from posts where id = ? and channel_id = ?))`,
        args: [user.id, channelId, Date.now(), video, channelId, post, channelId],
      },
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
