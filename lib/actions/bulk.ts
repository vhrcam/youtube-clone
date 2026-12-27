"use server";

import { access } from "../access";
import { videoAds } from "../adBreaks";
import { applyChange, type BulkChange } from "../bulkTypes";
import { addToPlaylist } from "../playlists";
import { studioVideo, videoDetails } from "../studio";
import { saveVideoAds } from "./monetization";
import { saveDetails } from "./studio";

export async function bulkEdit(ids: string[], change: BulkChange) {
  let error: string | undefined;
  for (const id of ids.slice(0, 200)) {
    const video = await studioVideo(id);
    if (!video) continue;
    const result =
      change.kind === "ads"
        ? await saveVideoAds(id, { ...videoAds(video), ...change.values })
        : await saveDetails(id, applyChange(videoDetails(video), change), Boolean(video.draft) && !(change.kind === "details" && change.values.visibility));
    if ("error" in result) error = result.error;
  }
  return { error };
}

export async function bulkPlaylists(ids: string[], lists: string[]) {
  const me = await access("edit");
  if (!me) return;
  for (const id of ids.slice(0, 200)) if (await studioVideo(id)) for (const list of lists) await addToPlaylist(me, list, id);
}
