import type { VideoLanguage } from "@/lib/languages";

export const audioStatus = ({ audio }: VideoLanguage) => audio && (audio === "published" ? "Published" : "Unpublished");

export function subtitleStatus({ subtitles, draft }: VideoLanguage) {
  if (subtitles === "published") return draft ? "Published, new draft" : "Published";
  return draft ? "Draft" : subtitles && "Automatic";
}
