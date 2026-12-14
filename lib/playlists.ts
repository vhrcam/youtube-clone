import "server-only";
import { batch, run } from "./db";
import { playlistId } from "./ids";
import { thumbnailUrl } from "./videos";

export type Visibility = "public" | "unlisted" | "private";

export type SaveOption = { id: string; title: string; visibility: Visibility; watchLater: boolean; saved: boolean; thumbnail: string | null };

export const VISIBILITIES: Visibility[] = ["public", "unlisted", "private"];

export async function watchLaterId(userId: string) {
  const id = `WL${userId}`;
  const now = Date.now();
  await run(
    "insert or ignore into playlists (id, user_id, title, visibility, kind, created_at, updated_at) values (?, ?, 'Watch later', 'private', 'watch_later', ?, ?)",
    [id, userId, now, now],
  );
  return id;
}

const firstVideo = (alias: string) =>
  `(select v.id || ':' || v.updated_at from playlist_items i join videos v on v.id = i.video_id
    where i.playlist_id = ${alias}.id and v.status = 'ready' order by i.position limit 1)`;

export function playlistThumb(first: unknown) {
  if (typeof first !== "string") return null;
  const [id, version] = first.split(":");
  return thumbnailUrl(id, version, "mqdefault");
}

export async function saveOptions(userId: string, videoId: string): Promise<SaveOption[]> {
  await watchLaterId(userId);
  const { rows } = await run(
    `select p.id, p.title, p.visibility, p.kind, ${firstVideo("p")} first,
       exists (select 1 from playlist_items i where i.playlist_id = p.id and i.video_id = ?) saved
     from playlists p where p.user_id = ?
     order by p.kind = 'watch_later' desc, p.updated_at desc`,
    [videoId, userId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    visibility: r.visibility as Visibility,
    watchLater: r.kind === "watch_later",
    saved: Boolean(r.saved),
    thumbnail: playlistThumb(r.first),
  }));
}

export async function isSaved(userId: string, videoId: string) {
  const { rows } = await run(
    "select 1 from playlist_items i join playlists p on p.id = i.playlist_id where p.user_id = ? and i.video_id = ? limit 1",
    [userId, videoId],
  );
  return rows.length > 0;
}

async function owned(userId: string, id: string) {
  const { rows } = await run("select title from playlists where id = ? and user_id = ?", [id, userId]);
  return rows[0] ? (rows[0].title as string) : null;
}

export async function addToPlaylist(userId: string, id: string, videoId: string) {
  const title = await owned(userId, id);
  if (title === null) return null;
  const now = Date.now();
  await batch([
    {
      sql: `insert or ignore into playlist_items (playlist_id, video_id, position, added_at)
            values (?, ?, coalesce((select max(position) from playlist_items where playlist_id = ?), 0) + 1, ?)`,
      args: [id, videoId, id, now],
    },
    { sql: "update playlists set updated_at = ? where id = ?", args: [now, id] },
  ]);
  return title;
}

export async function removeFromPlaylist(userId: string, id: string, videoId: string) {
  const title = await owned(userId, id);
  if (title === null) return null;
  await batch([
    { sql: "delete from playlist_items where playlist_id = ? and video_id = ?", args: [id, videoId] },
    { sql: "update playlists set updated_at = ? where id = ?", args: [Date.now(), id] },
  ]);
  return title;
}

export async function createPlaylist(userId: string, title: string, visibility: Visibility, description = "") {
  const id = playlistId();
  const now = Date.now();
  await run(
    "insert into playlists (id, user_id, title, description, visibility, kind, created_at, updated_at) values (?, ?, ?, ?, ?, 'custom', ?, ?)",
    [id, userId, title, description, visibility, now, now],
  );
  return id;
}
