"use server";

import { audioLibrary } from "../audio";
import { run } from "../db";
import { viewer } from "../session";

export async function loadTracks() {
  const me = await viewer();
  return me ? audioLibrary(me.id) : [];
}

export async function setSaved(trackId: string, saved: boolean) {
  const me = await viewer();
  if (!me) return;
  if (saved) await run("insert or ignore into audio_stars (user_id, track_id, created_at) values (?, ?, ?)", [me.id, trackId, Date.now()]);
  else await run("delete from audio_stars where user_id = ? and track_id = ?", [me.id, trackId]);
}

export async function addDownload(trackId: string) {
  const me = await viewer();
  if (!me) return;
  await run(
    `insert into audio_downloads (user_id, track_id, created_at) select ?, id, ? from audio_tracks where id = ?
     on conflict (user_id, track_id) do update set created_at = excluded.created_at`,
    [me.id, Date.now(), trackId],
  );
}
