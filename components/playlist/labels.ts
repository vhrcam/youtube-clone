import type { PlaylistSort, Visibility } from "@/lib/playlists";

export const VIS: Record<Visibility, { label: string; text: string; icon: "public" | "unlisted" | "lock" }> = {
  public: { label: "Public", text: "Anyone can search for and view", icon: "public" },
  unlisted: { label: "Unlisted", text: "Anyone with the link can view", icon: "unlisted" },
  private: { label: "Private", text: "Only you can view", icon: "lock" },
};

export const KINDS = {
  playlist: { name: "Playlist", unit: "video", icon: "playlists", full: "View full playlist" },
  podcast: { name: null, unit: "episode", icon: "podcasts", full: "View full podcast" },
  course: { name: "Course", unit: "lesson", icon: "school", full: "View full course" },
} as const;

export const SORTS: [PlaylistSort, string][] = [
  ["manual", "Manual"],
  ["votes", "Top voted"],
  ["added_new", "Date added (newest)"],
  ["added_old", "Date added (oldest)"],
  ["popular", "Most popular"],
  ["published_new", "Date published (newest)"],
  ["published_old", "Date published (oldest)"],
];

export const textError = (field: "title" | "description", text: string) => (/[<>\u2028]/.test(text) ? `Playlist ${field} cannot contain < or >` : null);
