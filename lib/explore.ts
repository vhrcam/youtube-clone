import "server-only";
import { run } from "./db";
import { restrictedFilter } from "./restricted";
import type { Destination, Tab } from "./destinations";
import { mediaUrl } from "./media";
import { type MovieCard, movies } from "./movies";
import { PLAYLIST_ORDER, type PlaylistCard } from "./playlists";
import { categoryPosts, type Post } from "./posts";
import { shoppableVideos, trendingProducts, type Product } from "./shopping";
import { localizePlaylists } from "./translations";
import { CARD_COLUMNS, progressColumn, PUBLIC, thumbnailUrl, toCard, type VideoCard } from "./videos";

type Format = "podcast" | "course";

type Query = {
  categories?: string[];
  tags?: string[];
  live?: "live" | "ended";
  shorts?: boolean;
  format?: Format;
  sort: "trending" | "recent" | "popular";
  limit: number;
};

async function videos(viewerId: string | null, q: Query, now: number): Promise<VideoCard[]> {
  if (q.categories && !q.categories.length && !q.tags?.length) return [];
  const me = viewerId ?? "";
  const where = [PUBLIC, "v.is_short = ?", await restrictedFilter()];
  const args: (string | number)[] = [q.shorts ? 1 : 0];
  const match: string[] = [];
  if (q.categories?.length) {
    match.push(`v.category in (${q.categories.map(() => "?").join(", ")})`);
    args.push(...q.categories);
  }
  if (q.tags?.length) {
    match.push(`exists (select 1 from json_each(v.tags) t where lower(t.value) in (${q.tags.map(() => "?").join(", ")}))`);
    args.push(...q.tags);
  }
  if (match.length) where.push(`(${match.join(" or ")})`);
  if (q.live) {
    where.push("v.live = ?");
    args.push(q.live);
  }
  if (q.format) {
    where.push("exists (select 1 from playlist_items i join playlists p on p.id = i.playlist_id where i.video_id = v.id and p.format = ? and p.visibility = 'public' and p.user_id not in (select user_id from channels where hidden_at is not null))");
    args.push(q.format);
  }
  const order =
    q.sort === "recent"
      ? "v.published_at desc"
      : q.sort === "popular"
        ? "v.views desc"
        : "(select count(*) from video_views vv where vv.video_id = v.id and vv.created_at > ?) desc, v.views desc";
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position
     from videos v join channels c on c.id = v.channel_id
     where ${where.join(" and ")}
       and not exists (select 1 from not_interested n where n.user_id = ? and n.video_id = v.id)
       and not exists (select 1 from hidden_channels hc where hc.user_id = ? and hc.channel_id = v.channel_id)
     order by ${order} limit ?`,
    [...args, me, me, ...(q.sort === "trending" ? [now - 14 * 86_400_000] : []), q.limit],
  );
  return rows.map(toCard);
}

export async function formatPlaylists(
  format: Format,
  { sort = "popular", now, channelId }: { sort?: "popular" | "recent"; now: number; channelId?: string },
): Promise<PlaylistCard[]> {
  const items = `from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${PUBLIC}`;
  const { rows } = await run(
    `select p.id, p.title, p.visibility, p.kind, p.updated_at, p.image_id, c.name channel_name, c.handle,
       (select count(*) ${items}) count,
       (select v.id || ':' || v.updated_at ${items} order by ${PLAYLIST_ORDER} limit 1) first
     from playlists p join channels c on c.user_id = p.user_id
     where p.format = ? and p.visibility = 'public' and p.kind = 'custom' and c.hidden_at is null${channelId ? " and c.id = ?" : ""}
     order by ${sort === "recent" ? "p.created_at desc" : "(select count(*) from video_views vv join playlist_items pi on pi.video_id = vv.video_id where pi.playlist_id = p.id and vv.created_at > ?) desc"}
     limit 24`,
    [format, ...(channelId ? [channelId] : []), ...(sort === "recent" ? [] : [now - 30 * 86_400_000])],
  );
  const cards = rows.flatMap((r) => {
    if (!Number(r.count)) return [];
    const [first, version] = String(r.first).split(":");
    return {
      id: r.id as string,
      title: r.title as string,
      visibility: "public" as const,
      kind: "custom" as const,
      count: Number(r.count),
      thumbnail: thumbnailUrl(first, version),
      firstVideo: first,
      updatedAt: Number(r.updated_at),
      owner: { name: r.channel_name as string, handle: r.handle as string },
      image: format === "podcast" ? mediaUrl(r.image_id as string | null) : null,
    };
  });
  return localizePlaylists(cards);
}

export type ExploreShelf =
  | { kind: "videos"; title: string; items: VideoCard[]; live?: boolean }
  | { kind: "shorts"; title: string; items: VideoCard[] }
  | { kind: "posts"; title: string; items: Post[] }
  | { kind: "playlists"; title: string; items: PlaylistCard[]; format: Format }
  | { kind: "products"; title: string; items: Product[] }
  | { kind: "movies"; title: string; items: MovieCard[] };

export type ExplorePage = { hero: VideoCard[]; shelves: ExploreShelf[] };

export const shelfSlug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type Plan =
  | { title: string; query: Omit<Query, "limit">; kind?: "videos" | "shorts"; dedupe?: boolean }
  | { title: string; playlists: Format; sort: "popular" | "recent" };

function plan(d: Destination, tab: Tab | null): { hero: Omit<Query, "limit"> | null; shelves: Plan[]; posts?: string } {
  const where = tab ? { categories: tab.categories, tags: tab.tags } : { categories: d.categories };
  const shorts: Plan = { title: "Shorts", kind: "shorts", query: { ...where, shorts: true, sort: "trending" } };
  switch (d.key) {
    case "live":
      return {
        hero: { live: "live", sort: "recent" },
        shelves: [
          { title: "Live Now", query: { live: "live", sort: "recent" } },
          { title: "Recent Live Streams", query: { live: "ended", sort: "recent" } },
          { title: "Live Now - News", query: { live: "live", categories: ["News & Politics"], sort: "recent" } },
          { title: "Live Now - Gaming", query: { live: "live", categories: ["Gaming"], sort: "recent" } },
          { title: "Live Now - Sports", query: { live: "live", categories: ["Sports"], sort: "recent" } },
        ],
      };
    case "music":
      return {
        hero: { ...where, sort: "trending" },
        shelves: [
          { title: "Trending", query: { ...where, sort: "trending" }, dedupe: true },
          { title: "New music videos", query: { ...where, sort: "recent" }, dedupe: true },
          { title: "Live Performances", query: { ...where, live: "ended", sort: "popular" } },
          shorts,
        ],
      };
    case "sports":
      return {
        hero: { ...where, sort: "trending" },
        shelves: [
          { title: "Live", query: { ...where, live: "live", sort: "recent" } },
          { title: "Trending", query: { ...where, sort: "trending" }, dedupe: true },
          { title: "Highlights", query: { ...where, sort: "recent" }, dedupe: true },
          shorts,
        ],
      };
    case "gaming":
      return {
        hero: { ...where, sort: "trending" },
        shelves: [
          { title: "Live", query: { ...where, live: "live", sort: "recent" } },
          { title: "Trending videos", query: { ...where, sort: "trending" }, dedupe: true },
          { title: "Recently uploaded", query: { ...where, sort: "recent" }, dedupe: true },
          shorts,
        ],
      };
    case "news":
      return {
        hero: null,
        shelves: [
          { title: "Top stories", query: { ...where, sort: "trending" }, dedupe: true },
          { title: "Live now: News", query: { ...where, live: "live", sort: "recent" } },
          { title: "Latest", query: { ...where, sort: "recent" }, dedupe: true },
          shorts,
        ],
        posts: tab?.slug === "top" ? "Latest news posts" : undefined,
      };
    case "podcasts":
      return {
        hero: null,
        shelves: [
          { title: "Popular podcasts", playlists: "podcast", sort: "popular" },
          { title: "Popular episodes", query: { format: "podcast", sort: "trending" }, dedupe: true },
          { title: "New episodes", query: { format: "podcast", sort: "recent" }, dedupe: true },
        ],
      };
    case "courses":
      return {
        hero: null,
        shelves: [
          { title: "Popular courses", playlists: "course", sort: "popular" },
          { title: "New courses", playlists: "course", sort: "recent" },
        ],
      };
    case "movies":
      return {
        hero: null,
        shelves: [
          { title: "Top picks", query: { ...where, sort: "trending" }, dedupe: true },
          { title: "New releases", query: { ...where, sort: "recent" }, dedupe: true },
          { title: "Most watched", query: { ...where, sort: "popular" }, dedupe: true },
          shorts,
        ],
      };
    default:
      return {
        hero: null,
        shelves: [
          { title: "Trending", query: { ...where, sort: "trending" }, dedupe: true },
          { title: "Latest", query: { ...where, sort: "recent" }, dedupe: true },
          shorts,
        ],
      };
  }
}

async function shoppingShelves(viewerId: string | null, limit: number): Promise<ExploreShelf[]> {
  const [products, videos] = await Promise.all([trendingProducts(200), shoppableVideos(viewerId, limit + 5)]);
  return [
    { kind: "products", title: "Trending products", items: products.slice(0, limit) },
    { kind: "videos", title: "Shop your favorite creators", items: videos.slice(5, limit + 5) },
    { kind: "products", title: "Under $10", items: products.filter((p) => p.price < 10).slice(0, limit) },
  ];
}

async function movieShelves(viewerId: string | null, limit: number): Promise<ExploreShelf[]> {
  const [sale, free] = await Promise.all([movies(viewerId, "sale", limit), movies(viewerId, "free", limit)]);
  return [
    { kind: "movies", title: "Buy or rent", items: sale },
    { kind: "movies", title: "Free with ads", items: free },
  ];
}

export async function explorePage(d: Destination, tabSlug: string | null, viewerId: string | null, now: number): Promise<ExplorePage> {
  if (d.key === "shopping") {
    const [hero, shelves] = await Promise.all([shoppableVideos(viewerId, 5), shoppingShelves(viewerId, 12)]);
    return { hero, shelves: shelves.filter((s) => s.items.length) };
  }
  if (d.key === "movies" && tabSlug === "purchased") {
    const items = viewerId ? await movies(viewerId, "owned", 60) : [];
    return { hero: [], shelves: items.length ? [{ kind: "movies", title: "Purchased", items }] : [] };
  }
  const tab = d.tabs ? (d.tabs.find((t) => t.slug === tabSlug) ?? d.tabs[0]) : null;
  const p = plan(d, tab);
  const [hero, lists, posts] = await Promise.all([
    p.hero ? videos(viewerId, { ...p.hero, limit: 5 }, now) : ([] as VideoCard[]),
    Promise.all(p.shelves.map((s) => ("playlists" in s ? formatPlaylists(s.playlists, { sort: s.sort, now }) : videos(viewerId, { ...s.query, limit: s.dedupe ? 24 : 12 }, now)))),
    p.posts ? categoryPosts(tab?.categories ?? d.categories, viewerId, 6) : [],
  ]);
  if (!hero.length && d.key === "live") hero.push(...(await videos(viewerId, { live: "ended", sort: "recent", limit: 5 }, now)));
  const shelves: ExploreShelf[] = d.key === "movies" ? (await movieShelves(viewerId, 12)).filter((s) => s.items.length) : [];
  const used = new Set(shelves.flatMap((s) => s.items.map((i) => i.id)));
  p.shelves.forEach((s, i) => {
    const dedupe = "playlists" in s || s.dedupe;
    const items = (dedupe ? lists[i].filter((v) => !used.has(v.id)) : lists[i]).slice(0, 12);
    if (dedupe) items.forEach((v) => used.add(v.id));
    if (!items.length) return;
    if ("playlists" in s) shelves.push({ kind: "playlists", title: s.title, items: items as PlaylistCard[], format: s.playlists });
    else shelves.push(s.kind === "shorts" ? { kind: "shorts", title: s.title, items: items as VideoCard[] } : { kind: "videos", title: s.title, items: items as VideoCard[], live: s.query.live === "live" });
    if (i === 0 && p.posts && posts.length) shelves.push({ kind: "posts", title: p.posts, items: posts });
  });
  if (p.posts && posts.length && !shelves.some((s) => s.kind === "posts")) shelves.unshift({ kind: "posts", title: p.posts, items: posts });
  return { hero, shelves };
}

export async function exploreShelf(d: Destination, tabSlug: string | null, slug: string, viewerId: string | null, now: number): Promise<ExploreShelf | null> {
  if (d.key === "shopping") return (await shoppingShelves(viewerId, 60)).find((s) => shelfSlug(s.title) === slug) ?? null;
  const tab = d.tabs ? (d.tabs.find((t) => t.slug === tabSlug) ?? d.tabs[0]) : null;
  if (d.key === "movies") {
    const own = (await movieShelves(viewerId, 60)).find((x) => shelfSlug(x.title) === slug);
    if (own) return own;
  }
  const s = plan(d, tab).shelves.find((x) => shelfSlug(x.title) === slug);
  if (!s) return null;
  if ("playlists" in s) return { kind: "playlists", title: s.title, items: await formatPlaylists(s.playlists, { sort: s.sort, now }), format: s.playlists };
  const items = await videos(viewerId, { ...s.query, limit: 60 }, now);
  return s.kind === "shorts" ? { kind: "shorts", title: s.title, items } : { kind: "videos", title: s.title, items, live: s.query.live === "live" };
}
