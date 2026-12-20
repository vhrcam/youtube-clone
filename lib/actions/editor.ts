"use server";

import { run } from "../db";
import { editState, keepRanges, startEdit, type Range } from "../editor";
import { viewer } from "../session";

async function ownVideo(videoId: string) {
  const me = await viewer();
  if (!me?.channel) return null;
  const { rows } = await run("select duration, status from videos where id = ? and channel_id = ?", [videoId, me.channel.id]);
  return rows[0] ? { duration: Number(rows[0].duration), ready: rows[0].status === "ready" } : null;
}

export async function saveVideoEdit(videoId: string, trim: Range, cuts: Range[]) {
  const video = await ownVideo(videoId);
  if (!video) return { error: "This video isn't available" };
  if (!video.ready) return { error: "Wait for your video to finish processing" };
  const keep = keepRanges(video.duration, trim, cuts);
  if (keep.reduce((s, [a, b]) => s + b - a, 0) < 1) return { error: "Your video needs to be at least 1 second long" };
  if (keep.length === 1 && keep[0][0] < 0.05 && keep[0][1] > video.duration - 0.05) return { error: "There are no changes to save" };
  if (!(await startEdit(videoId, keep))) return { error: "Your last changes are still processing" };
  return { state: await editState(videoId) };
}

export async function revertVideoEdit(videoId: string) {
  const video = await ownVideo(videoId);
  if (!video) return { error: "This video isn't available" };
  if (!(await editState(videoId)).edited) return { error: "This video hasn't been edited" };
  if (!(await startEdit(videoId, null))) return { error: "Your last changes are still processing" };
  return { state: await editState(videoId) };
}

export async function videoEditState(videoId: string) {
  return (await ownVideo(videoId)) ? editState(videoId) : null;
}
