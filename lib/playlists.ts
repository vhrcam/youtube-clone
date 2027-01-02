import "server-only";
import type { InStatement } from "@libsql/client";
import { withTests } from "./abTests";
import { channelsOf } from "./access";
import { chartList } from "./charts";
import { batch, run } from "./db";
import { newId, playlistId } from "./ids";
import { mediaFile, mediaUrl, videoDir } from "./media";
import path from "./path";
import { setVideoReaction } from "./reactions";
import type { ChannelRef } from "./session";
import { localizePlaylists } from "./translations";
import { CARD_COLUMNS, progressColumn, thumbnailUrl, toCard, type VideoCard } from "./videos";

// The person, and the owner of the channel they act as. Custom playlists belong to the channel; Watch later, Liked, saves and votes stay with the person.
export type Actor = { id: string; ownerId: string };

export type Visibility = "public" | "unlisted" | "private";

export type SaveOption = { id: string; title: string; visibility: Visibility; watchLater: boolean; saved: boolean; thumbnail: string | null };

export type PlaylistKind = "custom" | "watch_later" | "liked" | "chart";
export type PlaylistFormat = "podcast" | "course";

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
  format?: PlaylistFormat | null;
  image?: string | null;
  completed?: boolean;
};

export const VISIBILITIES: Visibility[] = ["public", "unlisted", "private"];

export const PLAYLIST_SORTS = ["manual", "votes", "added_new", "added_old", "popular", "published_new", "published_old"] as const;
export type PlaylistSort = (typeof PLAYLIST_SORTS)[number];

export const VOTING_OPTIONS = ["everyone", "collaborators", "off"] as const;
export type Voting = (typeof VOTING_OPTIONS)[number];

const VOTING = "coalesce(p.voting, case when p.collab_token is null then 'off' else 'collaborators' end)";
export const RANKED = `(p.visibility != 'private' and ${VOTING} != 'off')`;
export const SORT = `case when coalesce(p.sort, 'votes') != 'votes' then p.sort when ${RANKED} then 'votes' else 'manual' end`;
const VOTES = "from playlist_votes pv where pv.playlist_id = i.playlist_id and pv.video_id = i.video_id";
const OF_ITEM = "from playlists p where p.id = i.playlist_id";

// Needs playlist_items as i and videos as v. SQLite's order by can't see outer tables, so the playlist is looked up again.
export const PLAYLIST_ORDER = `(select case ${SORT}
    when 'votes' then (select -coalesce(sum(pv.value), 0) ${VOTES})
    when 'added_new' then -i.added_at
    when 'added_old' then i.added_at
    when 'popular' then -v.views
    when 'published_new' then -coalesce(v.published_at, v.created_at)
    when 'published_old' then coalesce(v.published_at, v.created_at)
    else 0 end ${OF_ITEM}),
  (select case ${SORT} when 'votes' then (select -coalesce(max(pv.voted_at), 0) ${VOTES}) else 0 end ${OF_ITEM}), i.position`;

const CHANNELS = `(select oc.id from channels oc where oc.user_id = (select id from me)
  union select cm.channel_id from channel_members cm where cm.user_id = (select id from me) and cm.accepted_at is not null)`;

export const VISIBLE = `v.status = 'ready' and (v.visibility = 'unlisted'
  or (v.visibility in ('public', 'members') and v.published_at <= unixepoch('subsec') * 1000)
  or v.channel_id in ${CHANNELS})`;

const SHOWN = `(c.hidden_at is null or c.id in ${CHANNELS})`;
export const OWN = "p.user_id = case p.kind when 'custom' then ? else ? end";
const MEMBER = "p.collab_token is not null and p.id in (select pc.playlist_id from playlist_collaborators pc where pc.user_id = ?)";
const WRITABLE = `(${OWN} or (${MEMBER}))`;
const own = (by: Actor) => [by.ownerId, by.id];
const writer = (by: Actor) => [...own(by), by.id];

const CARD_SQL = (where: string, order: string, join = "") => `
  with me (id) as (select ?)
  select p.id, p.title, p.visibility, p.kind, p.format, p.image_id, p.updated_at, c.id channel_id, c.hidden_at, p.collab_token, p.collab_open,
    (select count(*) from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${VISIBLE}) count,
    (select v.id || ':' || v.updated_at from playlist_items i join videos v on v.id = i.video_id
      where i.playlist_id = p.id and ${VISIBLE} order by ${PLAYLIST_ORDER} limit 1) first,
    u.first_name, u.last_name, c.name channel_name, c.handle, c.avatar_id, c.verified, p.user_id, p.description, p.created_at, p.comment_count, ${SORT} sort, p.voting voting_pick, ${VOTING} voting, ${RANKED} ranked,
    (select count(*) from playlist_items i where i.playlist_id = p.id) total,
    exists (select 1 from saved_playlists sp where sp.user_id = (select id from me) and sp.playlist_id = p.id) saved_by_me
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
    format: r.format as PlaylistFormat | null,
    image: r.format === "podcast" ? mediaUrl(r.image_id as string | null) : null,
  };
}

export async function channelPlaylists(channelId: string, viewerId: string | null, { sort = "added" }: { sort?: "added" | "updated" } = {}) {
  const { rows } = await run(
    CARD_SQL(`c.id = ? and p.kind = 'custom' and p.visibility = 'public' and ${SHOWN}`, sort === "updated" ? "p.updated_at desc" : "p.created_at desc"),
    [viewerId, channelId],
  );
  return localizePlaylists(rows.map(toPlaylistCard).filter((p) => p.count > 0));
}

export type PlaylistFound = { playlist: PlaylistCard & { description: string }; videos: { id: string; title: string; duration: number }[] };

export async function searchPlaylists(q: string, viewerId: string | null, limit: number): Promise<PlaylistFound[]> {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!words.length) return [];
  const matches = words.map(() => "(lower(p.title) like ? or lower(p.description) like ? or p.id in (select l.playlist_id from playlist_languages l where lower(l.title) like ?))").join(" and ");
  const { rows } = await run(`${CARD_SQL(`p.kind = 'custom' and p.visibility = 'public' and ${SHOWN} and ${matches}`, "p.updated_at desc")} limit ?`, [
    viewerId,
    ...words.flatMap((w) => Array(3).fill(`%${w}%`)),
    limit,
  ]);
  const found = await localizePlaylists(rows.map((r) => ({ ...toPlaylistCard(r), description: r.description as string })).filter((p) => p.count > 0));
  return Promise.all(
    found.map(async (playlist) => ({
      playlist,
      videos: (await playlistEntries({ kind: "custom", dbId: playlist.id }, viewerId, 2)).map((v) => ({ id: v.id, title: v.title, duration: v.duration })),
    })),
  );
}

export async function savedPlaylists(userId: string, viewerId: string | null, { publicOnly = false }: { publicOnly?: boolean } = {}) {
  const shown = publicOnly ? "p.visibility = 'public'" : "(p.visibility != 'private' or p.user_id = (select id from me))";
  const { rows } = await run(
    CARD_SQL(`s.user_id = ? and p.kind = 'custom' and ${shown} and ${SHOWN}`, "s.saved_at desc", "join saved_playlists s on s.playlist_id = p.id"),
    [viewerId, userId],
  );
  return localizePlaylists(rows.map(toPlaylistCard));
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

export async function finishedLessons(id: string, viewerId: string | null) {
  if (!viewerId) return [];
  const { rows } = await run(
    `with me (id) as (select ?)
     select v.id from playlist_items i join videos v on v.id = i.video_id join watch_history h on h.video_id = v.id and h.user_id = (select id from me)
     where i.playlist_id = ? and ${VISIBLE} and (h.finished = 1 or (v.duration > 0 and h.position >= v.duration * 0.9))`,
    [viewerId, id],
  );
  return rows.map((r) => r.id as string);
}

export type Course = { id: string; title: string; owner: string; thumbnail: string | null; count: number; done: string[] };

export async function courseFor(videoId: string, viewerId: string | null, list = ""): Promise<Course | null> {
  const linked = `p.id = ? and (p.visibility = 'unlisted' or c.id in ${CHANNELS})`;
  const where = `p.format = 'course' and (p.visibility = 'public' or (${linked})) and ${SHOWN} and p.id in (select i.playlist_id from playlist_items i where i.video_id = ?)`;
  const { rows } = await run(`${CARD_SQL(where, "p.id = ? desc, p.created_at desc")} limit 1`, [viewerId, list, videoId, list]);
  if (!rows[0]) return null;
  const [{ id, title, owner, thumbnail, count }] = await localizePlaylists([toPlaylistCard(rows[0])]);
  return { id, title, owner: owner.name, thumbnail, count, done: await finishedLessons(id, viewerId) };
}

export async function libraryPlaylists(by: Actor) {
  await watchLaterId(by.id);
  const badges = (list: PlaylistCard[]) =>
    Promise.all(list.map(async (p) => (p.format === "course" && p.count ? { ...p, completed: (await finishedLessons(p.id, by.id)).length === p.count } : p)));
  const [liked, cards, saved] = await Promise.all([
    likedCard(by.id),
    run(CARD_SQL(OWN, "p.kind = 'watch_later' desc, p.updated_at desc"), [by.id, ...own(by)]).then(({ rows }) => badges(rows.map(toPlaylistCard))),
    savedPlaylists(by.id, by.id).then(badges),
  ]);
  const owned = cards.filter((p) => p.kind === "custom");
  return { liked, watchLater: cards.find((p) => p.kind === "watch_later")!, owned, saved: saved.filter((p) => !owned.some((o) => o.id === p.id)) };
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

export const firstVideo = (list: string) => `(select v.id || ':' || v.updated_at from playlist_items i join videos v on v.id = i.video_id
    where i.playlist_id = ${list} and v.status = 'ready' order by ${PLAYLIST_ORDER} limit 1)`;

export function playlistThumb(first: unknown) {
  if (typeof first !== "string") return null;
  const [id, version] = first.split(":");
  return thumbnailUrl(id, version, "mqdefault");
}

export async function saveOptions(by: Actor, videoId: string): Promise<SaveOption[]> {
  await watchLaterId(by.id);
  const { rows } = await run(
    `select p.id, p.title, p.visibility, p.kind, ${firstVideo("p.id")} first,
       exists (select 1 from playlist_items i where i.playlist_id = p.id and i.video_id = ?) saved
     from playlists p where ${WRITABLE}
     order by p.kind = 'watch_later' desc, p.updated_at desc`,
    [videoId, ...writer(by)],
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

export async function isSaved(by: Actor, videoId: string) {
  const { rows } = await run(`select 1 from playlist_items i join playlists p on p.id = i.playlist_id where ${WRITABLE} and i.video_id = ? limit 1`, [
    ...writer(by),
    videoId,
  ]);
  return rows.length > 0;
}

async function writable(by: Actor, id: string) {
  const { rows } = await run(`select p.title, p.user_id, ${OWN} own from playlists p where p.id = ? and ${WRITABLE}`, [...own(by), id, ...writer(by)]);
  const r = rows[0];
  return r ? { title: r.title as string, own: Boolean(r.own), as: r.own ? (r.user_id as string) : by.id } : null;
}

export async function addToPlaylist(by: Actor, id: string, videoId: string) {
  const list = await writable(by, id);
  if (!list) return null;
  const now = Date.now();
  await batch([
    {
      sql: `insert or ignore into playlist_items (playlist_id, video_id, position, added_at, added_by)
            values (?, ?, coalesce((select max(position) from playlist_items where playlist_id = ?), 0) + 1, ?, ?)`,
      args: [id, videoId, id, now, list.as],
    },
    { sql: "update playlists set updated_at = ? where id = ?", args: [now, id] },
  ]);
  return list.title;
}

export async function addAllToPlaylist(by: Actor, id: string, videoIds: string[]) {
  const list = await writable(by, id);
  if (!list) return null;
  const now = Date.now();
  await batch([
    {
      sql: `with me (id) as (select ?), picked (id, n) as (select value, key + 1 from json_each(?))
            insert or ignore into playlist_items (playlist_id, video_id, position, added_at, added_by)
            select ?, v.id, coalesce((select max(position) from playlist_items where playlist_id = ?), 0) + picked.n, ?, ?
            from picked join videos v on v.id = picked.id where ${VISIBLE} and v.made_for_kids = 0`,
      args: [by.id, JSON.stringify(videoIds), id, id, now, list.as],
    },
    { sql: "update playlists set updated_at = ? where id = ?", args: [now, id] },
  ]);
  return list.title;
}

export async function removeFromPlaylist(by: Actor, id: string, videoId: string) {
  const list = await writable(by, id);
  if (!list) return null;
  const { rowsAffected } = await run(
    `delete from playlist_items where playlist_id = ? and video_id = ?${list.own ? "" : " and added_by = ?"}`,
    list.own ? [id, videoId] : [id, videoId, by.id],
  );
  if (!rowsAffected) return null;
  await run("update playlists set updated_at = ? where id = ?", [Date.now(), id]);
  return list.title;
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

export type PlaylistDetail = Omit<PlaylistCard, "owner"> & {
  dbId: string;
  description: string;
  owner: { userId: string; name: string; handle: string | null; avatar: string | null };
  own: boolean;
  saved: boolean;
  hidden: number;
  color: string;
  sort: PlaylistSort;
  voting: Voting | null;
  ranked: boolean;
  canVote: boolean;
  collab: Collab;
  views: number;
  createdAt?: number;
  comments?: { count: number; owner: ChannelRef };
};

export type Person = { userId: string; name: string; handle: string | null; avatar: string | null };

export type Collab = { on: boolean; open: boolean; token: string | null; member: boolean; invite: "valid" | "invalid" | null; people: Person[] };

const NO_COLLAB: Collab = { on: false, open: false, token: null, member: false, invite: null, people: [] };
const UNRANKED = { sort: "manual", voting: null, ranked: false, canVote: false } as const;

export const COUNTED = "(v.is_short = 1 or vv.watch_seconds >= case when v.duration > 0 then min(30, v.duration * 0.9) else 30 end)";

export async function playlistViews(id: string) {
  const { rows } = await run(`select count(*) n from video_views vv join videos v on v.id = vv.video_id where vv.list_id = ? and ${COUNTED}`, [id]);
  return Number(rows[0].n);
}

export type PlaylistEntry = VideoCard & {
  addedAt: number;
  position: number;
  addedBy: Person | null;
  mine: boolean;
  score: number;
  vote: number;
  votedAt: number;
  badge?: string | null;
};

const listId = (list: string, userId: string | null) => (list === "WL" ? (userId ? `WL${userId}` : null) : list);

const colors = new Map<string, string>();
const GRAY = "rgb(72, 72, 72)";

async function pictureColor(key: string, file: string) {
  if (colors.has(key)) return colors.get(key)!;
  try {
    const sharp = (await import("sharp")).default;
    const { channels } = await sharp(file).stats();
    const [r, g, b] = channels.map((c) => c.mean / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
    const h = max === min ? 0 : max === r ? ((g - b) / (max - min) + 6) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
    const color = `hsl(${Math.round(h * 60)} ${Math.round(Math.min(s, 0.45) * 100)}% 29%)`;
    colors.set(key, color);
    return color;
  } catch {
    return GRAY;
  }
}

export async function thumbColor(videoId: string | null) {
  const { rows } = videoId ? await run("select thumb, updated_at from videos where id = ?", [videoId]) : { rows: [] };
  return rows[0] ? pictureColor(`${videoId}:${rows[0].updated_at}`, path.join(videoDir(videoId!), "thumbs", `${rows[0].thumb}_mq.jpg`)) : GRAY;
}

const podcastColor = async (image: string) => pictureColor(image, (await mediaFile(image))?.file ?? "");

async function ownerOf(userId: string) {
  const { rows } = await run("select u.first_name, u.last_name, c.name channel_name, c.handle, c.avatar_id from users u left join channels c on c.user_id = u.id where u.id = ?", [userId]);
  const r = rows[0] ?? {};
  return { userId, name: ownerName(r), handle: (r.handle as string | null) ?? null, avatar: mediaUrl(r.avatar_id as string | null) };
}

const toPerson = (r: Record<string, unknown>): Person => ({
  userId: r.user_id as string,
  name: ownerName(r),
  handle: (r.handle as string | null) ?? null,
  avatar: mediaUrl(r.avatar_id as string | null),
});

async function collaboratorsOf(id: string) {
  const { rows } = await run(
    `select u.id user_id, u.first_name, u.last_name, c.name channel_name, c.handle, c.avatar_id
     from playlist_collaborators pc join users u on u.id = pc.user_id left join channels c on c.user_id = u.id
     where pc.playlist_id = ? order by pc.joined_at`,
    [id],
  );
  return rows.map(toPerson);
}

export async function getPlaylist(list: string, viewerId: string | null, { ownerId = viewerId, jct = null }: { ownerId?: string | null; jct?: string | null } = {}): Promise<PlaylistDetail | null> {
  if (list === "LL") {
    if (!viewerId) return null;
    const [card, owner, total] = await Promise.all([
      likedCard(viewerId),
      ownerOf(viewerId),
      run("select count(*) n from video_reactions where user_id = ? and value = 1", [viewerId]),
    ]);
    return {
      ...card,
      dbId: "LL",
      description: "",
      owner,
      own: true,
      saved: false,
      hidden: Number(total.rows[0].n) - card.count,
      color: await thumbColor(card.firstVideo),
      ...UNRANKED,
      collab: NO_COLLAB,
      views: 0,
    };
  }
  const id = listId(list, viewerId);
  if (!id) return null;
  const { rows } = await run(CARD_SQL("p.id = ?", "p.id"), [viewerId, id]);
  const r = rows[0];
  if (!r) return null;
  const custom = r.kind === "custom";
  const mine = r.user_id === viewerId || (custom && (await channelsOf(viewerId)).has(r.channel_id as string));
  if ((r.visibility === "private" || r.hidden_at != null) && !mine) return null;
  const card = toPlaylistCard(r);
  const own = r.user_id === (custom ? ownerId : viewerId);
  const on = r.collab_token != null;
  const open = Boolean(Number(r.collab_open));
  const [people, views, color] = await Promise.all([on ? collaboratorsOf(id) : [], card.kind === "custom" ? playlistViews(id) : 0, card.image ? podcastColor(r.image_id as string) : thumbColor(card.firstVideo)]);
  const member = people.some((p) => p.userId === viewerId);
  const original = { id, title: card.title, description: r.description as string };
  const [{ title, description }] = own ? [original] : await localizePlaylists([original]);
  return {
    ...card,
    dbId: id,
    title,
    description,
    owner: { userId: r.user_id as string, name: card.owner.name, handle: card.owner.handle, avatar: mediaUrl(r.avatar_id as string | null) },
    own,
    saved: Boolean(r.saved_by_me),
    hidden: Number(r.total) - card.count,
    color,
    sort: r.sort as PlaylistSort,
    voting: r.voting_pick as Voting | null,
    ranked: Boolean(r.ranked),
    canVote: Boolean(r.ranked) && (own || member || r.voting === "everyone"),
    views,
    createdAt: Number(r.created_at),
    ...(card.format === "course" &&
      card.visibility !== "private" && {
        comments: {
          count: Number(r.comment_count),
          owner: { id: r.channel_id as string, handle: card.owner.handle!, name: card.owner.name, avatar: mediaUrl(r.avatar_id as string | null), verified: Boolean(r.verified) },
        },
      }),
    collab: {
      on,
      open,
      token: own ? (r.collab_token as string | null) : null,
      member,
      invite: jct && !own && !member ? (on && open && jct === r.collab_token ? "valid" : "invalid") : null,
      people,
    },
  };
}

const adder = (r: Record<string, unknown>): Person | null =>
  r.a_id
    ? {
        userId: r.a_id as string,
        name: (r.a_channel as string | null) ?? [r.a_first, r.a_last].filter(Boolean).join(" "),
        handle: (r.a_handle as string | null) ?? null,
        avatar: mediaUrl(r.a_avatar as string | null),
      }
    : null;

export async function playlistEntries(detail: Pick<PlaylistDetail, "kind" | "dbId">, viewerId: string | null, limit = 500): Promise<PlaylistEntry[]> {
  const liked = detail.kind === "liked";
  const { rows } = await run(
    liked
      ? `with me (id) as (select ?)
         select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, r.created_at added_at, 0 pos
         from video_reactions r join videos v on v.id = r.video_id join channels c on c.id = v.channel_id
         where r.user_id = (select id from me) and r.value = 1 and ${VISIBLE} order by r.created_at desc limit ?`
      : `with me (id) as (select ?)
         select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, i.added_at, i.position pos,
           (select sum(pv.value) ${VOTES}) score, (select max(pv.voted_at) ${VOTES}) voted_at, (select pv.value ${VOTES} and pv.user_id = (select id from me)) vote,
           au.id a_id, au.first_name a_first, au.last_name a_last, ac.name a_channel, ac.handle a_handle, ac.avatar_id a_avatar
         from playlist_items i join videos v on v.id = i.video_id join channels c on c.id = v.channel_id
           join playlists pl on pl.id = i.playlist_id
           left join users au on au.id = coalesce(i.added_by, pl.user_id) left join channels ac on ac.user_id = au.id
         where i.playlist_id = ? and ${VISIBLE} order by ${PLAYLIST_ORDER} limit ?`,
    liked ? [viewerId, limit] : [viewerId, detail.dbId, limit],
  );
  return withTests(
    rows.map((r) => ({
      ...toCard(r),
      addedAt: Number(r.added_at),
      position: Number(r.pos),
      addedBy: adder(r),
      mine: Boolean(viewerId) && r.a_id === viewerId,
      score: Number(r.score ?? 0),
      vote: Number(r.vote ?? 0),
      votedAt: Number(r.voted_at ?? 0),
    })),
    viewerId,
  );
}

async function ownList(by: Actor, list: string) {
  const { rows } = await run(`select p.id, ${SORT} sort from playlists p where p.id = ? and ${OWN}`, [listId(list, by.id), ...own(by)]);
  return rows[0] ? { id: rows[0].id as string, sort: rows[0].sort as PlaylistSort } : null;
}

// What Undo puts back: the removed video with its old place, date and votes.
const g = globalThis as typeof globalThis & { __ytRemoved?: Map<string, InStatement[]> };
const removed = (g.__ytRemoved ??= new Map<string, InStatement[]>());

function keep(key: string, back: InStatement[]) {
  removed.set(key, back);
  setTimeout(() => removed.delete(key), 60_000).unref();
}

export async function removeEntry(by: Actor, list: string, videoId: string) {
  const key = `${by.id}:${list}:${videoId}`;
  if (list === "LL") {
    const { rows } = await run("select created_at from video_reactions where user_id = ? and video_id = ? and value = 1", [by.id, videoId]);
    if (!rows[0]) return null;
    await setVideoReaction(by.id, videoId, 0);
    keep(key, [{ sql: "update video_reactions set created_at = ? where user_id = ? and video_id = ?", args: [rows[0].created_at, by.id, videoId] }]);
    return "Liked videos";
  }
  const id = listId(list, by.id)!;
  const [item, votes] = await Promise.all([
    run("select position, added_at, added_by from playlist_items where playlist_id = ? and video_id = ?", [id, videoId]),
    run("select user_id, value, voted_at from playlist_votes where playlist_id = ? and video_id = ?", [id, videoId]),
  ]);
  const title = await removeFromPlaylist(by, id, videoId);
  const r = item.rows[0];
  if (title !== null && r)
    keep(key, [
      { sql: "insert or ignore into playlist_items (playlist_id, video_id, position, added_at, added_by) values (?, ?, ?, ?, ?)", args: [id, videoId, r.position, r.added_at, r.added_by] },
      ...votes.rows.map((v) => ({
        sql: "insert or ignore into playlist_votes (playlist_id, video_id, user_id, value, voted_at) values (?, ?, ?, ?, ?)",
        args: [id, videoId, v.user_id, v.value, v.voted_at],
      })),
      { sql: "update playlists set updated_at = ? where id = ?", args: [Date.now(), id] },
    ]);
  return title;
}

export async function restoreEntry(by: Actor, list: string, videoId: string) {
  const key = `${by.id}:${list}:${videoId}`;
  const back = removed.get(key);
  if (!back || (list !== "LL" && !(await writable(by, listId(list, by.id)!)))) return false;
  removed.delete(key);
  if (list === "LL") await setVideoReaction(by.id, videoId, 1);
  await batch(back);
  return true;
}

export async function moveEntry(by: Actor, list: string, videoId: string, before: string | null) {
  const mine = await ownList(by, list);
  if (mine?.sort !== "manual") return false;
  const { rows } = await run("select video_id, position from playlist_items where playlist_id = ? order by position", [mine.id]);
  const rest = rows.filter((r) => r.video_id !== videoId).map((r) => ({ id: r.video_id as string, pos: Number(r.position) }));
  if (rest.length === rows.length) return false;
  const at = before === null ? rest.length : rest.findIndex((r) => r.id === before);
  if (at < 0) return false;
  const pos = !rest.length ? 1 : at === 0 ? rest[0].pos - 1 : at === rest.length ? rest[at - 1].pos + 1 : (rest[at - 1].pos + rest[at].pos) / 2;
  await batch([
    { sql: "update playlist_items set position = ? where playlist_id = ? and video_id = ?", args: [pos, mine.id, videoId] },
    { sql: "update playlists set updated_at = ? where id = ?", args: [Date.now(), mine.id] },
  ]);
  return true;
}

export async function sortPlaylist(by: Actor, list: string, sort: PlaylistSort) {
  const mine = await ownList(by, list);
  if (!mine) return false;
  await run("update playlists set sort = ? where id = ?", [sort, mine.id]);
  return true;
}

export async function voteEntry(by: Actor, id: string, videoId: string, value: number) {
  const { rowsAffected } = await run(
    `insert into playlist_votes (playlist_id, video_id, user_id, value, voted_at)
     select i.playlist_id, i.video_id, ?, ?, ? from playlist_items i join playlists p on p.id = i.playlist_id left join channels c on c.user_id = p.user_id
     where i.playlist_id = ? and i.video_id = ? and p.kind = 'custom' and ${RANKED} and (c.hidden_at is null or p.user_id = ?)
       and (${VOTING} = 'everyone' or p.user_id = ? or (${MEMBER}))
     on conflict (playlist_id, video_id, user_id) do update set value = excluded.value, voted_at = excluded.voted_at`,
    [by.id, value, Date.now(), id, videoId, by.ownerId, by.ownerId, by.id],
  );
  return rowsAffected > 0;
}

export async function removeWatched(userId: string) {
  const id = await watchLaterId(userId);
  const { rowsAffected } = await run(
    `delete from playlist_items where playlist_id = ? and video_id in (
       select h.video_id from watch_history h join videos v on v.id = h.video_id where h.user_id = ? and h.position >= v.duration * 0.9)`,
    [id, userId],
  );
  if (rowsAffected) await run("update playlists set updated_at = ? where id = ?", [Date.now(), id]);
  return rowsAffected;
}

export type PlaylistPatch = {
  title?: string;
  description?: string;
  visibility?: Visibility;
  voting?: Voting;
  sort?: PlaylistSort;
  language?: string;
  format?: PlaylistFormat | null;
  image_id?: string;
};

export async function updatePlaylist(userId: string, id: string, patch: PlaylistPatch) {
  const fields = (["title", "description", "visibility", "voting", "sort", "language", "format", "image_id"] as const).filter((k) => patch[k] !== undefined);
  if (!fields.length) return false;
  const { rowsAffected } = await run(
    `update playlists set ${fields.map((k) => `${k} = ?`).join(", ")}, updated_at = ? where id = ? and user_id = ? and kind = 'custom'`,
    [...fields.map((k) => patch[k]!), Date.now(), id, userId],
  );
  return rowsAffected > 0;
}

export async function deletePlaylist(userId: string, id: string) {
  const { rowsAffected } = await run("delete from playlists where id = ? and user_id = ? and kind = 'custom'", [id, userId]);
  return rowsAffected > 0;
}

export async function savePlaylist({ id: userId, ownerId }: Actor, id: string, on: boolean) {
  if (!on) {
    await batch([
      { sql: "delete from saved_playlists where user_id = ? and playlist_id = ?", args: [userId, id] },
      { sql: "delete from playlist_collaborators where user_id = ? and playlist_id = ?", args: [userId, id] },
    ]);
    return true;
  }
  const { rowsAffected } = await run(
    `insert or ignore into saved_playlists (user_id, playlist_id, saved_at)
     select ?, p.id, ? from playlists p where p.id = ? and p.kind = 'custom' and p.visibility != 'private' and p.user_id != ?
       and not exists (select 1 from channels hc where hc.user_id = p.user_id and hc.hidden_at is not null)`,
    [userId, Date.now(), id, ownerId],
  );
  return rowsAffected > 0;
}

export async function setCollaborate(userId: string, id: string, on: boolean) {
  if (on) {
    const { rows } = await run(
      `update playlists set collab_token = coalesce(collab_token, ?), collab_open = 1,
         visibility = case visibility when 'private' then 'unlisted' else visibility end, updated_at = ?
       where id = ? and user_id = ? and kind = 'custom' returning collab_token, visibility`,
      [newId(), Date.now(), id, userId],
    );
    return rows[0] ? { token: rows[0].collab_token as string, visibility: rows[0].visibility as Visibility } : null;
  }
  const { rowsAffected } = await run("update playlists set collab_token = null where id = ? and user_id = ? and kind = 'custom'", [id, userId]);
  if (!rowsAffected) return null;
  await run("delete from playlist_collaborators where playlist_id = ?", [id]);
  return { token: null, visibility: null };
}

export async function setCollabOpen(userId: string, id: string, open: boolean) {
  const { rowsAffected } = await run("update playlists set collab_open = ? where id = ? and user_id = ? and collab_token is not null", [open ? 1 : 0, id, userId]);
  return rowsAffected > 0;
}

export async function removeCollaborator(ownerId: string, id: string, userId: string) {
  const { rowsAffected } = await run(
    "delete from playlist_collaborators where playlist_id = ? and user_id = ? and playlist_id in (select id from playlists where user_id = ?)",
    [id, userId, ownerId],
  );
  return rowsAffected > 0;
}

export async function joinPlaylist({ id: userId, ownerId }: Actor, id: string, token: string) {
  const { rows } = await run(
    `select 1 from playlists p left join channels c on c.user_id = p.user_id
     where p.id = ? and p.kind = 'custom' and p.user_id != ? and p.collab_token = ? and p.collab_open = 1 and p.visibility != 'private' and c.hidden_at is null`,
    [id, ownerId, token],
  );
  if (!rows.length) return false;
  const now = Date.now();
  await batch([
    { sql: "insert or ignore into playlist_collaborators (playlist_id, user_id, joined_at) values (?, ?, ?)", args: [id, userId, now] },
    { sql: "insert or ignore into saved_playlists (user_id, playlist_id, saved_at) values (?, ?, ?)", args: [userId, id, now] },
  ]);
  return true;
}

export async function chartPlaylist(list: string, viewerId: string | null) {
  const chart = await chartList(list, viewerId);
  if (!chart) return null;
  const first = chart.videos[0] ?? null;
  const detail: PlaylistDetail = {
    id: list,
    dbId: list,
    title: chart.title,
    visibility: "public",
    kind: "chart",
    count: chart.videos.length,
    thumbnail: first?.thumbnail ?? null,
    firstVideo: first?.id ?? null,
    updatedAt: chart.updatedAt,
    description: "",
    owner: { userId: "", name: chart.owner ?? "", handle: null, avatar: null },
    own: false,
    saved: false,
    hidden: 0,
    color: await thumbColor(first?.id ?? null),
    ...UNRANKED,
    collab: NO_COLLAB,
    views: await playlistViews(list),
  };
  const entries: PlaylistEntry[] = chart.videos.map((v, i) => ({
    ...v,
    addedAt: chart.updatedAt,
    position: i,
    addedBy: null,
    mine: false,
    score: 0,
    vote: 0,
    votedAt: 0,
    badge: chart.owner === null && chart.ranks[i] != null ? `#${chart.ranks[i]} hyped` : null,
  }));
  return { detail, entries };
}
