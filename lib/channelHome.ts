import "server-only";
import { channelCollabs, channelCounts, channelVideos, membersOnlyVideos } from "./channels";
import { topClips } from "./clips";
import { placeholders, run } from "./db";
import { DEFAULT_KINDS, DEFAULT_SECTIONS, type ForYouKind, type HomeSection, type SectionType } from "./homeSections";
import { mediaUrl } from "./media";
import { restrictedFilter } from "./restricted";
import { channelProducts } from "./shopping";
import { CARD_COLUMNS, progressColumn, PUBLIC, thumbnailUrl, toCard, type VideoCard } from "./videos";

export type HomeLayout = { home: boolean; trailer: string | null; featured: string | null; sections: HomeSection[] };
export type Preview = { count: number; items: { id: string; name: string; image: string | null; duration?: number }[] };

export async function homeLayout(channelId: string): Promise<HomeLayout> {
  const { rows } = await run("select home_off, trailer_id, featured_id, sections from channels where id = ?", [channelId]);
  const r = rows[0];
  return {
    home: !r?.home_off,
    trailer: (r?.trailer_id as string | null) ?? null,
    featured: (r?.featured_id as string | null) ?? null,
    sections: r?.sections ? (JSON.parse(r.sections as string) as HomeSection[]) : DEFAULT_SECTIONS,
  };
}

const KIND: Record<ForYouKind, string> = { videos: "v.is_short = 0 and v.live is null", shorts: "v.is_short = 1", live: "v.live in ('live', 'ended')" };
const YEAR = 365 * 86_400_000;

export async function channelForYou(channelId: string, viewerId: string, { kinds = DEFAULT_KINDS, recent }: HomeSection, now: number) {
  const { rows } = await run(
    `with seen as (select video_id from watch_history where user_id = ?2 order by watched_at desc limit 60),
       likes (tag, n) as (select t.value, count(*) from seen join videos w on w.id = seen.video_id, json_each(w.tags) t group by t.value)
     select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position,
       (select coalesce(sum(n), 0) from likes where tag in (select value from json_each(v.tags))) fit
     from videos v join channels c on c.id = v.channel_id
     where v.channel_id = ?1 and ${PUBLIC} and v.published_at > ?3 and (${kinds.map((k) => `(${KIND[k]})`).join(" or ")}) and exists (select 1 from seen) and ${await restrictedFilter(false)}
     order by coalesce(position, 0) >= v.duration * 0.9, fit desc, v.views desc limit 12`,
    [channelId, viewerId, recent ? now - YEAR : 0],
  );
  return rows.length < 4 ? [] : rows.map(toCard);
}

export async function publicSubscriptions(channelId: string) {
  const { rows } = await run(
    `select c.id from subscriptions s join channels k on k.user_id = s.user_id join users u on u.id = s.user_id join channels c on c.id = s.channel_id
     where k.id = ? and u.private_subscriptions = 0 and c.hidden_at is null order by c.subscriber_count desc limit 24`,
    [channelId],
  );
  return rows.map((r) => r.id as string);
}

const small = (v: VideoCard) => ({ id: v.id, name: v.title, image: v.thumbnail.replace("hq720", "mqdefault"), duration: v.duration });
const shown = (list: VideoCard[], count = list.length): Preview => ({ count, items: list.slice(0, 5).map(small) });

export async function sectionPreviews(channelId: string): Promise<Partial<Record<SectionType, Preview>>> {
  const videos = (options: Parameters<typeof channelVideos>[1]) => channelVideos(channelId, { collabs: true, ...options });
  const [counts, latest, popular, shorts, popularShorts, live, collabs, members, products, clips, subscribed, posts] = await Promise.all([
    channelCounts(channelId),
    videos({ live: false, limit: 5 }),
    videos({ live: false, sort: "popular", limit: 5 }),
    videos({ shorts: true, limit: 5 }),
    videos({ shorts: true, sort: "popular", limit: 5 }),
    videos({ live: true }),
    channelCollabs(channelId, null),
    membersOnlyVideos(channelId, null),
    channelProducts(channelId),
    topClips(channelId),
    publicSubscriptions(channelId),
    run("select id, text, image_id from posts where channel_id = ? and community_id is null and scheduled_at is null order by created_at desc limit 5", [channelId]),
  ]);
  const people = subscribed.length ? await run(`select id, name, avatar_id from channels where id in (${placeholders(subscribed.length)}) order by subscriber_count desc limit 5`, subscribed) : { rows: [] };
  return {
    videos: shown(latest, counts.videos),
    popular: shown(popular, counts.videos),
    shorts: shown(shorts, counts.shorts),
    popular_shorts: shown(popularShorts, counts.shorts),
    live: shown(live.filter((v) => v.live === "live")),
    past_live: shown(live.filter((v) => v.live === "ended")),
    upcoming: shown(live.filter((v) => v.liveAt != null)),
    collabs: shown(collabs),
    members: shown(members),
    products: { count: products.length, items: products.slice(0, 5).map((p) => ({ id: p.id, name: p.title, image: p.image })) },
    clips: { count: clips.length, items: clips.slice(0, 5).map((c) => ({ ...small(c.video), id: c.id, name: c.title, duration: c.end - c.start })) },
    subscriptions: { count: subscribed.length, items: people.rows.map((r) => ({ id: r.id as string, name: r.name as string, image: mediaUrl(r.avatar_id as string | null) })) },
    posts: { count: counts.posts, items: posts.rows.filter((r) => r.image_id).map((r) => ({ id: r.id as string, name: r.text as string, image: mediaUrl(r.image_id as string) })) },
  };
}

export async function playlistPreviews(channelId: string) {
  const { rows } = await run(
    `select p.id, p.title, v.id video, v.title name, v.duration, v.updated_at, count(v.id) over (partition by p.id) count, row_number() over (partition by p.id order by i.position) n
     from playlists p join channels c on c.user_id = p.user_id
       left join playlist_items i on i.playlist_id = p.id left join videos v on v.id = i.video_id and ${PUBLIC}
     where c.id = ? and p.visibility = 'public' and p.kind = 'custom' order by p.updated_at desc, p.id, n`,
    [channelId],
  );
  const lists = new Map<string, { id: string; title: string } & Preview>();
  for (const r of rows) {
    const list = lists.get(r.id as string) ?? { id: r.id as string, title: r.title as string, count: Number(r.count), items: [] };
    if (r.video && list.items.length < 5) list.items.push({ id: r.video as string, name: r.name as string, image: thumbnailUrl(r.video as string, r.updated_at, "mqdefault"), duration: Number(r.duration) });
    lists.set(list.id, list);
  }
  return [...lists.values()];
}
