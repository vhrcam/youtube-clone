"use server";

import { DENIED } from "../access";
import { normalizeEmail } from "../auth";
import { batch, run } from "../db";
import { notify } from "../notifications";
import { studioVideo } from "../studio";

const MAX = 50;

async function sharesOf(videoId: string) {
  const { rows } = await run("select email from video_shares where video_id = ? order by created_at, email", [videoId]);
  return rows.map((r) => r.email as string);
}

export async function loadShares(videoId: string) {
  return (await studioVideo(videoId)) ? sharesOf(videoId) : [];
}

export async function saveShares(videoId: string, emails: string[], tell: boolean) {
  const video = await studioVideo(videoId);
  if (!video) return { error: DENIED };
  const list = [...new Set(emails.map(normalizeEmail).filter(Boolean))];
  const bad = list.find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (bad) return { error: `${bad} isn't a valid email address` };
  if (list.length > MAX) return { error: `You can share a private video with up to ${MAX} people` };
  const before = new Set(await sharesOf(videoId));
  const now = Date.now();
  await batch([
    { sql: "delete from video_shares where video_id = ? and email not in (select value from json_each(?))", args: [videoId, JSON.stringify(list)] },
    { sql: "insert or ignore into video_shares (video_id, email, created_at) select ?, value, ? from json_each(?)", args: [videoId, now, JSON.stringify(list)] },
  ]);
  const added = list.filter((e) => !before.has(e));
  if (tell && added.length) {
    const { rows } = await run("select id from users where lower(email) in (select value from json_each(?))", [JSON.stringify(added)]);
    for (const r of rows) await notify({ userId: r.id as string, type: "private_video", actorChannelId: video.channel_id as string, videoId });
  }
  return { list };
}
