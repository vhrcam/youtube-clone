import type { Visibility } from "@/lib/playlists";

export const VIS: Record<Visibility, { label: string; text: string; icon: "public" | "unlisted" | "lock" }> = {
  public: { label: "Public", text: "Anyone can search for and view", icon: "public" },
  unlisted: { label: "Unlisted", text: "Anyone with the link can view", icon: "unlisted" },
  private: { label: "Private", text: "Only you can view", icon: "lock" },
};

export const titleError = (title: string) => (/[<>]/.test(title) ? "Playlist title cannot contain < or >" : null);
