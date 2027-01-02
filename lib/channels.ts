import "server-only";
import { withTests } from "./abTests";
import type { BannerClip } from "./bannerTypes";
import { run } from "./db";
import { cleanHandle } from "./handles";
import { restrictedFilter } from "./restricted";
import { mediaUrl } from "./media";
import { BANNER } from "./videoBanner";
import { CARD_COLUMNS, LISTED, progressColumn, PUBLIC, toCard } from "./videos";

export type Channel = {
  id: string;
  handle: string;
  name: string;
  avatar: string | null;
  banner: string | null;
  bannerVideo: BannerClip | null;
  description: string;
  subscriberCount: number;
  videoCount: number;
  viewCount: number;
  verified: boolean;
  links: { title: string; url: string }[];
  country: string | null;
  createdAt: number;
  userId: string;
  hidden: boolean;
  community: { wait: number } | null;
  pronouns: Pronouns | null;
  hasEmail: boolean;
  homeOff: boolean;
};

export type Pronouns = { list: string[]; who: "everyone" | "subscribers" };

const HELD = "select channel_id from channel_changes where field = 'handle' and old = ? and created_at > unixepoch('subsec') * 1000 - 14 * 86400000";

async function load(where: string, value: string): Promise<Channel | null> {
  const { rows } = await run(
    `select c.*,
       (select count(*) from videos v where v.channel_id = c.id and ${PUBLIC}) video_count,
       (select coalesce(sum(v.views), 0) from videos v where v.channel_id = c.id and ${PUBLIC}) view_count,
       ${BANNER} banner_clip
     from channels c where ${where}`,
    [value],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id as string,
    handle: r.handle as string,
    name: r.name as string,
    avatar: mediaUrl(r.avatar_id as string | null),
    banner: mediaUrl(r.banner_id as string | null),
    bannerVideo: r.banner_clip ? { id: r.banner_clip as string, start: Number(r.banner_start) / 1000, end: Number(r.banner_end) / 1000 } : null,
    description: r.description as string,
    subscriberCount: Number(r.subscriber_count),
    videoCount: Number(r.video_count),
    viewCount: Number(r.view_count),
    verified: Boolean(r.verified),
    links: JSON.parse(r.links as string),
    country: (r.country as string | null) ?? null,
    createdAt: Number(r.created_at),
    userId: r.user_id as string,
    hidden: Boolean(r.hidden_at),
    community: r.community_on ? { wait: Number(r.community_wait) } : null,
    pronouns: r.pronouns ? { list: (r.pronouns as string).split("/"), who: r.pronouns_who === "subscribers" ? "subscribers" : "everyone" } : null,
    hasEmail: Boolean(r.contact_email),
    homeOff: Boolean(r.home_off),
  };
}

export const getChannel = (id: string) => load("c.id = ?", id);
export async function getChannelByHandle(raw: string) {
  const handle = cleanHandle(raw);
  return (await load("c.handle = ?", handle)) ?? (await load(`c.id = (${HELD} order by created_at desc limit 1)`, handle));
}
export const getChannelByUser = (userId: string) => load("c.user_id = ?", userId);

export type ChannelSort = "latest" | "popular" | "oldest";

const ORDER: Record<ChannelSort, string> = {
  latest: "v.published_at desc",
  popular: "v.views desc",
  oldest: "v.published_at asc",
};

const ON_CHANNEL = `v.id in (select id from videos where channel_id = ?1 union all
  select x.video_id from video_collaborators x join channels k on k.id = x.channel_id where x.channel_id = ?1 and x.accepted_at is not null and k.show_collabs = 1)`;

export async function channelVideos(
  channelId: string,
  { shorts = false, live, sort = "latest", viewerId = null, limit = 60, collabs = false }: { shorts?: boolean; live?: boolean; sort?: ChannelSort; viewerId?: string | null; limit?: number; collabs?: boolean } = {},
) {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position
     from videos v join channels c on c.id = v.channel_id
     where ${collabs ? ON_CHANNEL : "v.channel_id = ?1"} and ${LISTED} and v.is_short = ? and ${await restrictedFilter(false)}${live === undefined ? "" : ` and v.live is ${live ? "not " : ""}null`}
     order by ${ORDER[sort] ?? ORDER.latest} limit ?`,
    [channelId, shorts ? 1 : 0, limit],
  );
  return withTests(rows.map(toCard), viewerId);
}

export async function channelSearch(channelId: string, query: string, viewerId: string | null) {
  const terms = query.match(/[\p{L}\p{N}]+/gu)?.map((t) => `"${t}"*`).join(" ");
  if (!terms) return [];
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, v.description
     from videos_fts f join videos v on v.id = f.id join channels c on c.id = v.channel_id
     where videos_fts match ?2 and ${ON_CHANNEL} and ${LISTED} and ${await restrictedFilter(false)}
     order by bm25(videos_fts, 0, 10, 2, 4, 1) limit 50`,
    [channelId, terms],
  );
  return withTests(
    rows.map((r) => ({ ...toCard(r), description: r.description as string })),
    viewerId,
  );
}

export async function channelCounts(channelId: string) {
  const [videos, playlists, posts] = await Promise.all([
    run(
      `select sum(v.is_short = 0 and v.live is null) videos, sum(v.is_short = 1) shorts, sum(v.live is not null) live from videos v where ${ON_CHANNEL} and ${LISTED}`,
      [channelId],
    ),
    run(
      `select count(*) n, sum(p.format = 'podcast') podcasts, sum(p.format = 'course') courses from playlists p join channels c on c.user_id = p.user_id
       where c.id = ? and p.kind = 'custom' and p.visibility = 'public'
         and exists (select 1 from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${PUBLIC})`,
      [channelId],
    ),
    run("select count(*) n, (select count(*) from products where channel_id = ?) products from posts where channel_id = ? and community_id is null and scheduled_at is null", [channelId, channelId]),
  ]);
  return {
    videos: Number(videos.rows[0]?.videos ?? 0),
    shorts: Number(videos.rows[0]?.shorts ?? 0),
    live: Number(videos.rows[0]?.live ?? 0),
    playlists: Number(playlists.rows[0]?.n ?? 0),
    podcasts: Number(playlists.rows[0]?.podcasts ?? 0),
    courses: Number(playlists.rows[0]?.courses ?? 0),
    posts: Number(posts.rows[0]?.n ?? 0),
    products: Number(posts.rows[0]?.products ?? 0),
  };
}

export async function channelCollabs(channelId: string, viewerId: string | null, limit = 24) {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position
     from videos v join channels c on c.id = v.channel_id
     where v.id in (select x.video_id from video_collaborators x join videos w on w.id = x.video_id where x.accepted_at is not null and (x.channel_id = ?1 or w.channel_id = ?1))
       and ${LISTED} and ${await restrictedFilter(false)} order by v.published_at desc limit ?`,
    [channelId, limit],
  );
  return withTests(rows.map(toCard), viewerId);
}

export async function membersOnlyVideos(channelId: string, viewerId: string | null) {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position
     from videos v join channels c on c.id = v.channel_id
     where v.channel_id = ? and ${LISTED} and v.visibility = 'members' order by v.published_at desc limit 60`,
    [channelId],
  );
  return withTests(rows.map(toCard), viewerId);
}
