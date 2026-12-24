export type SectionType = "videos" | "popular" | "shorts" | "popular_shorts" | "live" | "upcoming" | "past_live" | "playlists" | "playlist" | "collabs" | "posts" | "channels";
export type HomeSection = { type: SectionType; playlistId?: string; channelIds?: string[]; title?: string };

export const SECTION_LABEL: Record<SectionType, string> = {
  videos: "Videos",
  popular: "Popular videos",
  shorts: "Shorts",
  popular_shorts: "Popular Shorts",
  live: "Live now",
  upcoming: "Upcoming live streams",
  past_live: "Past live streams",
  playlists: "Created playlists",
  playlist: "Single playlist",
  collabs: "Collaborations",
  posts: "Posts",
  channels: "Featured channels",
};

export const SECTION_TYPES = Object.keys(SECTION_LABEL) as SectionType[];
export const REPEATABLE: SectionType[] = ["playlist", "channels"];
export const DEFAULT_SECTIONS: HomeSection[] = [{ type: "videos" }, { type: "upcoming" }, { type: "shorts" }, { type: "live" }, { type: "past_live" }, { type: "posts" }, { type: "playlists" }, { type: "popular" }];
export const MAX_SECTIONS = 12;
export const MAX_FEATURED_CHANNELS = 12;
