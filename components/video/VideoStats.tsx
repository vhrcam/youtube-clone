import { Icon } from "@/components/icons";
import { formatAgoShort, formatCount, formatViews } from "@/lib/format";
import type { VideoCard } from "@/lib/videos";
import { premiereMeta } from "./premiere";

const liveMeta = (video: VideoCard, now: number) => premiereMeta(video, now) ?? (video.live === "live" ? `${formatCount(video.watching ?? 0)} watching` : null);

export const publishedAgo = (video: Pick<VideoCard, "live" | "publishedAt">, now: number) => `${video.live === "ended" ? "Streamed " : ""}${formatAgoShort(video.publishedAt, now)}`;

export const rowMeta = (video: VideoCard, now: number) => liveMeta(video, now) ?? `${video.membersOnly ? "" : `${video.views ? formatCount(video.views) : "No views"} • `}${publishedAgo(video, now)}`;

export function Stats({ views, ago }: { views: number; ago: string }) {
  return (
    <p className="flex items-center gap-2">
      {views ? (
        <span aria-label={formatViews(views)} className="flex items-center gap-1">
          <Icon name="playSmall" size={12} className="shrink-0" />
          {formatCount(views)}
        </span>
      ) : (
        <span className="shrink-0">No views</span>
      )}
      <span className="truncate">{ago}</span>
    </p>
  );
}

export default function VideoStats({ video, now }: { video: VideoCard; now: number }) {
  const line = liveMeta(video, now) ?? (video.membersOnly ? publishedAgo(video, now) : null);
  return line ? <p>{line}</p> : <Stats views={video.views} ago={publishedAgo(video, now)} />;
}
