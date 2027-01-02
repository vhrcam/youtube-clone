"use server";

import { MAX_CLIP, MIN_CLIP, clipId } from "../clips";
import { screenText } from "../community";
import { run } from "../db";
import { countElement } from "../impressions";
import { viewer } from "../session";

export async function createClip(input: { videoId: string; title: string; start: number; end: number }): Promise<{ error: string } | { id: string }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to create clips" };
  if (!me.channel) return { error: "Create a channel to create clips" };
  const title = String(input.title ?? "").trim().slice(0, 140);
  if (!title) return { error: "Add a title for your clip" };
  const { rows } = await run(
    "select v.channel_id, v.duration, v.visibility, v.status, v.is_short, v.made_for_kids, v.live, c.user_id, c.clips_off from videos v join channels c on c.id = v.channel_id where v.id = ?",
    [input.videoId],
  );
  const v = rows[0];
  if (!v || v.status !== "ready" || (v.visibility === "private" && v.user_id !== me.id)) return { error: "This video isn't available" };
  if (Number(v.is_short) || Number(v.made_for_kids) || Number(v.clips_off) || v.live === "live") return { error: "Clipping is turned off for this video" };
  const screened = await screenText(v.channel_id as string, me.channel.id, title);
  if (screened === "hidden") return { error: "You can't create clips from this channel" };
  if (screened === "held") return { error: "Your title has words this channel doesn't allow" };
  const start = Math.round(Number(input.start) * 1000);
  const end = Math.round(Number(input.end) * 1000);
  const length = end - start;
  if (!Number.isFinite(length) || start < 0 || end > Number(v.duration) * 1000 + 500 || length < MIN_CLIP * 1000 - 50 || length > MAX_CLIP * 1000 + 50) {
    return { error: `Clips must be between ${MIN_CLIP} and ${MAX_CLIP} seconds long` };
  }
  const id = clipId();
  await run("insert into clips (id, video_id, channel_id, title, start_ms, end_ms, views, created_at) values (?, ?, ?, ?, ?, ?, 0, ?)", [
    id,
    input.videoId,
    me.channel.id,
    title,
    start,
    end,
    Date.now(),
  ]);
  return { id };
}

export async function deleteClip(id: string) {
  const me = await viewer();
  if (!me?.channel) return;
  await run("delete from clips where id = ? and channel_id = ?", [id, me.channel.id]);
}

export async function viewClip(id: string) {
  const { rows } = await run("update clips set views = views + 1 where id = ? returning video_id", [id]);
  if (rows.length) await countElement(rows[0].video_id as string, `clip:${id}`, false);
}
