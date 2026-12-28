export type SectionType =
  | "foryou"
  | "videos"
  | "popular"
  | "shorts"
  | "popular_shorts"
  | "live"
  | "upcoming"
  | "past_live"
  | "collabs"
  | "playlist"
  | "playlists"
  | "multiple"
  | "members"
  | "subscriptions"
  | "channels"
  | "clips"
  | "posts"
  | "products";

export type ForYouKind = "videos" | "shorts" | "live";
export type HomeSection = { type: SectionType; playlistId?: string; playlistIds?: string[]; channelIds?: string[]; title?: string; kinds?: ForYouKind[]; recent?: boolean };

export const SECTION_LABEL: Record<SectionType, string> = {
  foryou: "For You",
  videos: "Videos",
  popular: "Popular videos",
  shorts: "Short videos",
  popular_shorts: "Popular Shorts",
  live: "Live now",
  upcoming: "Upcoming live streams",
  past_live: "Past live streams",
  collabs: "Collaborations",
  playlist: "Single playlist",
  playlists: "Created playlists",
  multiple: "Multiple playlists",
  members: "Members-only videos",
  subscriptions: "Subscriptions",
  channels: "Featured channels",
  clips: "Top community clips",
  posts: "Posts",
  products: "Products from your store",
};

export const SECTION_GROUPS: [string, SectionType[]][] = [
  ["Videos", ["foryou", "videos", "popular", "shorts", "popular_shorts", "live", "upcoming", "past_live", "collabs"]],
  ["Playlists", ["playlist", "playlists", "multiple"]],
  ["Memberships", ["members"]],
  ["Channels", ["subscriptions", "channels"]],
  ["More", ["clips", "posts", "products"]],
];

export const SECTION_TYPES = Object.keys(SECTION_LABEL) as SectionType[];
export const REPEATABLE: SectionType[] = ["playlist", "multiple", "channels"];
export const FOR_YOU_KINDS: Record<ForYouKind, string> = { videos: "Videos", shorts: "Shorts", live: "Live streams" };
export const DEFAULT_KINDS: ForYouKind[] = ["videos", "live"];
export const DEFAULT_SECTIONS: HomeSection[] = [
  { type: "foryou" },
  { type: "videos" },
  { type: "upcoming" },
  { type: "shorts" },
  { type: "live" },
  { type: "past_live" },
  { type: "posts" },
  { type: "playlists" },
  { type: "popular" },
];
export const MAX_SECTIONS = 12;
export const MAX_PICKS = 12;
