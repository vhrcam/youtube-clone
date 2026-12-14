import "server-only";
import { batch, run } from "./db";
import { playlistId } from "./ids";
import { thumbnailUrl } from "./videos";

export type Visibility = "public" | "unlisted" | "private";

export type SaveOption = { id: string; title: string; visibility: Visibility; watchLater: boolean; saved: boolean; thumbnail: string | null };

export type PlaylistKind = "custom" | "watch_later" | "liked";

export type PlaylistCard = {
  id: string;
  title: string;
  visibility: Visibility;
  kind: PlaylistKind;
  count: number;
  thumbnail: string | null;
  firstVideo: string | null;
  updatedAt: number;
  owner: { name: string; handle: string | null };
};

export const VISIBILITIES: Visibility[] = ["public", "unlisted", "private"];

export const VISIBLE = `v.status = 'ready' and (v.visibility = 'unlisted'
  or (v.visibility = 'public' and v.published_at <= strftime('%s', 'now') * 1000)
  or v.channel_id = (select oc.id from channels oc where oc.user_id = (select id from me)))`;

const CARD_SQL = (where: string, order: string, join = "") => `
  with me (id) as (select ?)
  select p.id, p.title, p.visibility, p.kind, p.updated_at,
    (select count(*) from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${VISIBLE}) count,
    (select v.id || ':' || v.updated_at from playlist_items i join videos v on v.id = i.video_id
      where i.playlist_id = p.id and ${VISIBLE} order by i.position limit 1) first,
    u.first_name, u.last_name, c.name channel_name, c.handle
  from playlists p join users u on u.id = p.user_id left join channels c on c.user_id = p.user_id ${join}
  where ${where} order by ${order}`;

const ownerName = (r: Record<string, unknown>) => (r.channel_name as string | null) ?? [r.first_name, r.last_name].filter(Boolean).join(" ");

function cardThumb(first: unknown) {
  if (typeof first !== "string") return { thumbnail: null, firstVideo: null };
  const [id, version] = first.split(":");
  return { thumbnail: thumbnailUrl(id, version), firstVideo: id };
}

function toPlaylistCard(r: Record<string, unknown>): PlaylistCard {
  return {
    id: r.kind === "watch_later" ? "WL" : (r.id as string),
    title: r.title as string,
    visibility: r.visibility as Visibility,
    kind: r.kind as PlaylistKind,
    count: Number(r.count),
    ...cardThumb(r.first),
    updatedAt: Number(r.updated_at),
    owner: { name: ownerName(r), handle: (r.handle as string | null) ?? null },
  };
}

export async function channelPlaylists(channelId: string, viewerId: string | null, { sort = "added" }: { sort?: "added" | "updated" } = {}) {
  const { rows } = await run(
    CARD_SQL("c.id = ? and p.kind = 'custom' and p.visibility = 'public'", sort === "updated" ? "p.updated_at desc" : "p.created_at desc"),
    [viewerId, channelId],
  );
  return rows.map(toPlaylistCard).filter((p) => p.count > 0);
}

export async function userPlaylists(userId: string) {
  const { rows } = await run(CARD_SQL("p.user_id = ? and p.kind = 'custom'", "p.updated_at desc"), [userId, userId]);
  return rows.map(toPlaylistCard);
}

export async function savedPlaylists(userId: string, viewerId: string | null, { publicOnly = false }: { publicOnly?: boolean } = {}) {
  const shown = publicOnly ? "p.visibility = 'public'" : "(p.visibility != 'private' or p.user_id = (select id from me))";
  const { rows } = await run(
    CARD_SQL(`s.user_id = ? and p.kind = 'custom' and ${shown}`, "s.saved_at desc", "join saved_playlists s on s.playlist_id = p.id"),
    [viewerId, userId],
  );
  return rows.map(toPlaylistCard);
}

export async function likedCard(userId: string): Promise<PlaylistCard> {
  const liked = `from video_reactions r join videos v on v.id = r.video_id where r.user_id = u.id and r.value = 1 and ${VISIBLE}`;
  const { rows } = await run(
    `with me (id) as (select ?)
     select u.first_name, u.last_name, c.name channel_name, c.handle,
       (select count(*) ${liked}) count,
       (select max(r.created_at) ${liked}) updated,
       (select v.id || ':' || v.updated_at ${liked} order by r.created_at desc limit 1) first
     from users u left join channels c on c.user_id = u.id where u.id = (select id from me)`,
    [userId],
  );
  const r = rows[0] ?? {};
  return {
    id: "LL",
    title: "Liked videos",
    visibility: "private",
    kind: "liked",
    count: Number(r.count ?? 0),
    ...cardThumb(r.first),
    updatedAt: Number(r.updated ?? 0),
    owner: { name: ownerName(r), handle: (r.handle as string | null) ?? null },
  };
}

export async function libraryPlaylists(userId: string) {
  await watchLaterId(userId);
  const [liked, own, saved] = await Promise.all([
    likedCard(userId),
    run(CARD_SQL("p.user_id = ?", "p.kind = 'watch_later' desc, p.updated_at desc"), [userId, userId]),
    savedPlaylists(userId, userId),
  ]);
  const owned = own.rows.map(toPlaylistCard);
  return { liked, watchLater: owned.find((p) => p.kind === "watch_later")!, owned: owned.filter((p) => p.kind === "custom"), saved };
}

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
