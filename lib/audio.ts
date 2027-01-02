import "server-only";
import { run } from "./db";

export type AudioTrack = {
  id: string;
  kind: "music" | "sfx";
  title: string;
  artist: string | null;
  genre: string | null;
  mood: string | null;
  category: string | null;
  bpm: number | null;
  vocals: boolean;
  duration: number;
  attribution: string | null;
  addedAt: number;
  saved: number | null;
  downloaded: number | null;
  url: string;
};

export async function audioLibrary(userId: string): Promise<AudioTrack[]> {
  const { rows } = await run(
    `select t.*, s.created_at saved, d.created_at downloaded from audio_tracks t
     left join audio_stars s on s.track_id = t.id and s.user_id = ?
     left join audio_downloads d on d.track_id = t.id and d.user_id = ? order by t.added_at desc, t.title`,
    [userId, userId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    kind: r.kind as AudioTrack["kind"],
    title: r.title as string,
    artist: (r.artist as string | null) ?? null,
    genre: (r.genre as string | null) ?? null,
    mood: (r.mood as string | null) ?? null,
    category: (r.category as string | null) ?? null,
    bpm: r.bpm == null ? null : Number(r.bpm),
    vocals: Boolean(r.vocals),
    duration: Number(r.duration),
    attribution: (r.attribution as string | null) ?? null,
    addedAt: Number(r.added_at),
    saved: r.saved == null ? null : Number(r.saved),
    downloaded: r.downloaded == null ? null : Number(r.downloaded),
    url: `/media/audio/${r.id}`,
  }));
}
