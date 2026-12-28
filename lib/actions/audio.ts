"use server";

import { audioLibrary } from "../audio";
import { run } from "../db";
import { viewer } from "../session";

export async function loadTracks() {
  const me = await viewer();
  return me ? audioLibrary(me.id) : [];
}

export async function setStarred(trackId: string, starred: boolean) {
  const me = await viewer();
  if (!me) return;
  if (starred) await run("insert or ignore into audio_stars (user_id, track_id, created_at) values (?, ?, ?)", [me.id, trackId, Date.now()]);
  else await run("delete from audio_stars where user_id = ? and track_id = ?", [me.id, trackId]);
}
