import "server-only";
import { BRAND } from "./brand";
import { run } from "./db";
import { restrictedFilter } from "./restricted";
import type { Actor } from "./playlists";
import { shortsStart } from "./shorts";
import { PUBLIC, thumbnailUrl } from "./videos";

export type ShortsSound = {
  id: string;
  title: string;
  by: string;
  source: { thumbnail: string; channel: { handle: string; name: string; avatar: string | null } } | null;
  shorts: { id: string; title: string; thumbnail: string; views: number }[];
};

export async function getSound(id: string, viewer: Actor | null): Promise<ShortsSound | null> {
  const [track] = (await run("select title, artist from audio_tracks where id = ?", [id])).rows;
  if (track) {
    const { rows } = await run(
      `select v.id, v.title, v.views, v.updated_at from video_music m join videos v on v.id = m.video_id
       where m.track_id = ? and v.is_short = 1 and ${PUBLIC} and ${await restrictedFilter()}
       order by v.views desc, v.id limit 120`,
      [id],
    );
    return {
      id,
      title: track.title as string,
      by: (track.artist as string | null) ?? `${BRAND} Audio Library`,
      source: null,
      shorts: rows.map((r) => ({ id: r.id as string, title: r.title as string, thumbnail: thumbnailUrl(r.id as string, r.updated_at), views: Number(r.views) })),
    };
  }
  const start = await shortsStart(id, viewer);
  if (!("short" in start)) return null;
  const { short } = start;
  if (short.track) return getSound(short.track, viewer);
  return {
    id,
    title: short.title,
    by: `@${short.channel.handle}`,
    source: { thumbnail: short.thumbnail, channel: short.channel },
    shorts: [{ id, title: short.title, thumbnail: short.thumbnail, views: short.views }],
  };
}
