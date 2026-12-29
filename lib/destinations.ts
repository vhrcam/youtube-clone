import type { IconName } from "@/components/icons";

export type DestinationKey = "shopping" | "music" | "movies" | "live" | "gaming" | "news" | "sports" | "courses" | "fashion" | "podcasts";

export type Tab = { slug: string; label: string; categories?: string[]; tags?: string[] };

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

const MOVIE_TABS: Tab[] = [
  { slug: "browse", label: "Browse", categories: ["Film & Animation"] },
  { slug: "purchased", label: "Purchased" },
];

export const DESTINATIONS: Destination[] = [
  { key: "shopping", name: "Shopping", path: "/channel/UCkYQyvc_i9hXEo4xic9Hh2g", icon: "shopping", channelId: "UCkYQyvc_i9hXEo4xic9Hh2g", header: "icon", categories: [] },
  { key: "music", name: "Music", path: "/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ", icon: "music", channelId: "UC-9-kyTW8ZkZNDHQJ6FgpwQ", header: "topic", categories: ["Music"] },
  { key: "movies", name: "Movies & TV", path: "/feed/storefront", icon: "movies", header: "title", categories: ["Film & Animation"], tabs: MOVIE_TABS },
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
