"use server";

import { run } from "../db";
import { viewer } from "../session";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user.id;
}

export async function notInterested(videoId: string) {
  await run("insert or ignore into not_interested (user_id, video_id, created_at) values (?, ?, ?)", [await me(), videoId, Date.now()]);
}

export async function undoNotInterested(videoId: string) {
  await run("delete from not_interested where user_id = ? and video_id = ?", [await me(), videoId]);
}

export async function hideChannel(channelId: string) {
  await run("insert or ignore into hidden_channels (user_id, channel_id, created_at) values (?, ?, ?)", [await me(), channelId, Date.now()]);
}

export async function undoHideChannel(channelId: string) {
  await run("delete from hidden_channels where user_id = ? and channel_id = ?", [await me(), channelId]);
}
