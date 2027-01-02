"use server";

import { placeholders, run } from "../db";
import { editorData } from "../editorData";
import { editState, keepRanges, startEdit, type Edit } from "../editor";
import { MAX_BLURS, MAX_SONGS, MIN_LENGTH, type Blur, type Change, type Range, type Song } from "../editTypes";
import { studioVideo } from "../studio";

const VIEW_LIMIT = 100_000;
const LENGTH_LIMIT = 6 * 3600;

const between = (n: unknown, min: number, max: number) => Math.min(max, Math.max(min, Number(n) || 0));

export async function loadEditor(videoId: string) {
  const video = await studioVideo(videoId, "view");
  return video && editorData(video);
}

export async function videoEditState(videoId: string) {
  return (await studioVideo(videoId, "view")) ? editState(videoId) : null;
}

const cleanBlurs = (blurs: Blur[], duration: number) =>
  blurs.slice(0, MAX_BLURS).flatMap((b): Blur[] => {
    const [x, y] = [between(b.box[0], 0, 1), between(b.box[1], 0, 1)];
    const [w, h] = [between(b.box[2], 0, 1 - x), between(b.box[3], 0, 1 - y)];
    const [start, end] = [between(b.start, 0, duration), between(b.end, 0, duration)];
    if (w < 0.02 || h < 0.02 || end - start < 0.1) return [];
    return [{ face: Number.isInteger(b.face) ? b.face : undefined, shape: b.shape === "oval" ? "oval" : "box", track: Boolean(b.track), box: [x, y, w, h], at: between(b.at, 0, duration), start, end }];
  });

async function cleanSongs(songs: Song[], duration: number) {
  const some = songs.slice(0, MAX_SONGS);
  if (!some.length) return [];
  const { rows } = await run(`select id, duration from audio_tracks where id in (${placeholders(some.length)})`, some.map((s) => s.track));
  const lengths = new Map(rows.map((r) => [r.id, Number(r.duration)]));
  return some.flatMap((s): Song[] => {
    const full = lengths.get(s.track);
    if (!full) return [];
    const [start, from] = [between(s.start, 0, duration), between(s.from, 0, full)];
    const length = between(s.length, 0, Math.min(full - from, duration - start));
    return length < 0.1 ? [] : [{ track: s.track, start, from, length, mix: between(s.mix, 0, 1) }];
  });
}

export async function saveVideoEdit(videoId: string, change: Change) {
  const video = await studioVideo(videoId, "edit");
  if (!video) return { error: "This video isn't available" };
  if (video.status !== "ready") return { error: "Wait for your video to finish processing" };
  const duration = Number(video.duration);
  if (duration > LENGTH_LIMIT) return { error: "Videos longer than 6 hours can't be edited" };
  const onlyFaces = "blurs" in change && change.blurs.every((b) => b.face !== undefined);
  if (Number(video.views) > VIEW_LIMIT && video.partner !== "partner" && !onlyFaces) return { error: "Videos with more than 100,000 views can't be edited" };

  let edit: Edit;
  if ("trim" in change) {
    const keep = keepRanges(duration, change.trim, change.cuts);
    const left = keep.reduce((sum, [a, b]) => sum + b - a, 0);
    if (left < MIN_LENGTH) return { error: "Your video needs to be at least 1 second long" };
    edit = { keep: left > duration - 0.05 ? [] : keep };
  } else if ("blurs" in change) edit = { blurs: cleanBlurs(change.blurs, duration) };
  else {
    const mute = change.mute?.map((t) => between(t, 0, duration)) as Range | undefined;
    edit = { songs: await cleanSongs(change.songs, duration), mute: mute && mute[1] > mute[0] ? mute : null };
  }
  if (!Object.values(edit).some((part) => part?.length)) return { error: "There are no changes to save" };
  if (!(await startEdit(videoId, edit))) return { error: "Your last changes are still processing" };
  return { state: await editState(videoId) };
}
