import "server-only";
import { cache } from "react";
import { access } from "./access";
import { run } from "./db";
import { mediaUrl } from "./media";
import { PLAYLIST_ORDER, type PlaylistFormat, type PlaylistSort, RANKED, SORT, type Visibility } from "./playlists";
import { thumbnailUrl } from "./videos";

export type Feed = { url: string; visibility: Visibility; paid: boolean; waiting: number; ready: number };

export type StudioPlaylist = {
  id: string;
  title: string;
  description: string;
  visibility: Visibility;
  format: PlaylistFormat | null;
  sort: PlaylistSort;
  ranked: boolean;
  language: string | null;
  count: number;
  thumbnail: string | null;
  image: string | null;
  updatedAt: number;
  feed: Feed | null;
};

const ITEMS = "from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and v.status = 'ready'";
const EPISODES = "(select count(*) from podcast_episodes e join videos v on v.id = e.video_id where e.feed_id = f.id and v.status";

export async function studioPlaylists(userId: string, id?: string): Promise<StudioPlaylist[]> {
  const { rows } = await run(
    `select p.id, p.title, p.description, p.visibility, p.format, p.language, p.image_id, p.updated_at, ${SORT} sort, ${RANKED} ranked,
       (select count(*) ${ITEMS}) count, (select v.id || ':' || v.updated_at ${ITEMS} order by ${PLAYLIST_ORDER} limit 1) first,
       f.url, f.visibility feed_visibility, f.paid, ${EPISODES} not in ('ready', 'failed')) waiting, ${EPISODES} = 'ready') ready
     from playlists p left join podcast_feeds f on f.playlist_id = p.id
     where p.user_id = ? and p.kind = 'custom'${id ? " and p.id = ?" : ""} order by p.updated_at desc`,
    id ? [userId, id] : [userId],
  );
  return rows.map((r) => {
    const [first, version] = typeof r.first === "string" ? r.first.split(":") : [null, null];
    return {
      id: r.id as string,
      title: r.title as string,
      description: r.description as string,
      visibility: r.visibility as Visibility,
      format: r.format as PlaylistFormat | null,
      sort: r.sort as PlaylistSort,
      ranked: Boolean(r.ranked),
      language: r.language as string | null,
      count: Number(r.count),
      thumbnail: first ? thumbnailUrl(first, version) : null,
      image: r.format === "podcast" ? mediaUrl(r.image_id as string | null) : null,
      updatedAt: Number(r.updated_at),
      feed: r.url
        ? { url: r.url as string, visibility: r.feed_visibility as Visibility, paid: Boolean(r.paid), waiting: Number(r.waiting), ready: Number(r.ready) }
        : null,
    };
  });
}

export const studioPlaylist = cache(async (id: string) => {
  const me = await access("view");
  return me ? (await studioPlaylists(me.ownerId, id))[0] ?? null : null;
});

export type PlaylistVideo = {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  duration: number;
  short: boolean;
  status: string;
  visibility: string;
  views: number;
  published: number | null;
  channel: string | null;
  episode: boolean;
};

export async function playlistVideos(id: string, channelId: string): Promise<PlaylistVideo[]> {
  const { rows } = await run(
    `select v.id, v.title, v.description, v.updated_at, v.duration, v.is_short, v.status, v.scheduled_at, v.visibility, v.views, v.published_at, case when v.channel_id != ? then c.name end channel,
       exists (select 1 from podcast_episodes e where e.video_id = v.id) episode
     from playlist_items i join videos v on v.id = i.video_id join channels c on c.id = v.channel_id
     where i.playlist_id = ? and (v.channel_id = ? or (v.status = 'ready' and v.visibility in ('public', 'unlisted') and c.hidden_at is null))
     order by ${PLAYLIST_ORDER}`,
    [channelId, id, channelId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    description: r.description as string,
    thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
    duration: Number(r.duration),
    short: Boolean(r.is_short),
    status: r.status as string,
    visibility: r.scheduled_at == null ? (r.visibility as string) : "scheduled",
    views: Number(r.views),
    published: r.published_at == null ? null : Number(r.published_at),
    channel: r.channel as string | null,
    episode: Boolean(r.episode),
  }));
}
