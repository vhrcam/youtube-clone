import "server-only";
import type { IconName } from "@/components/icons";
import { run } from "./db";
import { categoryPosts, type Post } from "./posts";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

export type DestinationKey = "shopping" | "music" | "movies" | "live" | "gaming" | "news" | "sports" | "courses" | "fashion" | "podcasts";

type Tab = { slug: string; label: string; categories?: string[]; tags?: string[] };

export type Destination = {
  key: DestinationKey;
  name: string;
  path: string;
  icon: IconName;
  channelId?: string;
  header: "topic" | "icon" | "title";
  categories: string[];
  tabs?: Tab[];
};

const NEWS_TABS: Tab[] = [
  { slug: "top", label: "Top stories", categories: ["News & Politics"] },
  { slug: "sports", label: "Sports", categories: ["Sports"] },
  { slug: "entertainment", label: "Entertainment", categories: ["Entertainment", "Film & Animation", "Music", "Comedy"] },
  { slug: "business", label: "Business", tags: ["business", "economy", "finance", "markets"] },
  { slug: "technology", label: "Technology", categories: ["Science & Technology"] },
  { slug: "world", label: "World", tags: ["world", "international"] },
  { slug: "national", label: "National", tags: ["national", "united states", "us"] },
  { slug: "health", label: "Health", tags: ["health", "medicine", "fitness"] },
];

export const DESTINATIONS: Destination[] = [
  { key: "shopping", name: "Shopping", path: "/channel/UCkYQyvc_i9hXEo4xic9Hh2g", icon: "shopping", channelId: "UCkYQyvc_i9hXEo4xic9Hh2g", header: "icon", categories: [] },
  { key: "music", name: "Music", path: "/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ", icon: "music", channelId: "UC-9-kyTW8ZkZNDHQJ6FgpwQ", header: "topic", categories: ["Music"] },
  { key: "movies", name: "Movies & TV", path: "/feed/storefront", icon: "movies", header: "title", categories: ["Film & Animation"] },
  { key: "live", name: "Live", path: "/channel/UC4R8DWoMoI7CAwX8_LjQHig", icon: "live", header: "icon", categories: [] },
  { key: "gaming", name: "Gaming", path: "/gaming", icon: "gaming", header: "icon", categories: ["Gaming"] },
  { key: "news", name: "News", path: "/channel/UCYfdidRxbB8Qhf0Nx7ioOYw", icon: "news", header: "title", categories: ["News & Politics"], tabs: NEWS_TABS },
  { key: "sports", name: "Sports", path: "/channel/UCEgdi0XIXXZ-qJOFPf4JSKw", icon: "sports", channelId: "UCEgdi0XIXXZ-qJOFPf4JSKw", header: "topic", categories: ["Sports"] },
  { key: "courses", name: "Courses", path: "/feed/courses_destination", icon: "courses", header: "icon", categories: ["Education"] },
  { key: "fashion", name: "Fashion & Beauty", path: "/channel/UCrpQ4p1Ql_hG8rKXIKM1MOQ", icon: "fashion", header: "icon", categories: ["Howto & Style"] },
  { key: "podcasts", name: "Podcasts", path: "/feed/podcasts", icon: "podcasts", header: "title", categories: [] },
];

export const destination = (key: DestinationKey) => DESTINATIONS.find((d) => d.key === key)!;
export const destinationByChannel = (id: string) => DESTINATIONS.find((d) => d.path === `/channel/${id}`) ?? null;

type Query = {
  categories?: string[];
  tags?: string[];
  live?: "live" | "ended";
  shorts?: boolean;
  sort: "trending" | "recent" | "popular";
  limit: number;
};

async function videos(viewerId: string | null, q: Query, now: number): Promise<VideoCard[]> {
  if (q.categories && !q.categories.length && !q.tags?.length) return [];
  const me = viewerId ?? "";
  const where = [PUBLIC, "v.is_short = ?"];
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

export type ExploreShelf =
  | { kind: "videos"; title: string; items: VideoCard[]; live?: boolean }
  | { kind: "shorts"; title: string; items: VideoCard[] }
  | { kind: "posts"; title: string; items: Post[] };

export type ExplorePage = { hero: VideoCard[]; shelves: ExploreShelf[] };

type Plan = { title: string; query: Omit<Query, "limit">; kind?: "videos" | "shorts"; dedupe?: boolean };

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

export async function explorePage(d: Destination, tabSlug: string | null, viewerId: string | null, now: number): Promise<ExplorePage> {
  const tab = d.tabs ? (d.tabs.find((t) => t.slug === tabSlug) ?? d.tabs[0]) : null;
  const p = plan(d, tab);
  const [hero, lists, posts] = await Promise.all([
    p.hero ? videos(viewerId, { ...p.hero, limit: 5 }, now) : ([] as VideoCard[]),
    Promise.all(p.shelves.map((s) => videos(viewerId, { ...s.query, limit: s.dedupe ? 24 : 12 }, now))),
    p.posts ? categoryPosts(tab?.categories ?? d.categories, viewerId, 6) : [],
  ]);
  if (!hero.length && d.key === "live") hero.push(...(await videos(viewerId, { live: "ended", sort: "recent", limit: 5 }, now)));
  const used = new Set<string>();
  const shelves: ExploreShelf[] = [];
  p.shelves.forEach((s, i) => {
    const items = (s.dedupe ? lists[i].filter((v) => !used.has(v.id)) : lists[i]).slice(0, 12);
    if (s.dedupe) items.forEach((v) => used.add(v.id));
    if (!items.length) return;
    shelves.push(s.kind === "shorts" ? { kind: "shorts", title: s.title, items } : { kind: "videos", title: s.title, items, live: s.query.live === "live" });
    if (i === 0 && p.posts && posts.length) shelves.push({ kind: "posts", title: p.posts, items: posts });
  });
  if (p.posts && posts.length && !shelves.some((s) => s.kind === "posts")) shelves.unshift({ kind: "posts", title: p.posts, items: posts });
  return { hero, shelves };
}
