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
  duration: number;
  attribution: string | null;
  addedAt: number;
  starred: boolean;
  url: string;
};

export async function audioLibrary(userId: string): Promise<AudioTrack[]> {
  const { rows } = await run(
    `select t.*, s.track_id is not null starred from audio_tracks t
     left join audio_stars s on s.track_id = t.id and s.user_id = ? order by t.added_at desc, t.title`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    kind: r.kind as AudioTrack["kind"],
    title: r.title as string,
    artist: (r.artist as string | null) ?? null,
    genre: (r.genre as string | null) ?? null,
    mood: (r.mood as string | null) ?? null,
    category: (r.category as string | null) ?? null,
    duration: Number(r.duration),
    attribution: (r.attribution as string | null) ?? null,
    addedAt: Number(r.added_at),
    starred: Boolean(r.starred),
    url: `/media/audio/${r.id}`,
  }));
}
