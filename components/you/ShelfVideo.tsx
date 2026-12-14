import Link from "next/link";
import { ChannelName } from "@/components/video/VideoCard";
import Thumbnail from "@/components/video/Thumbnail";
import VideoMenu from "@/components/video/VideoMenu";
import { formatAgo, formatViews } from "@/lib/format";
import type { VideoCard } from "@/lib/videos";

export default function ShelfVideo({ video, now, href }: { video: VideoCard; now: number; href?: string }) {
  const link = href ?? `/watch?v=${video.id}`;
  return (
    <div className="group relative w-[210px] shrink-0">
      <Link href={link} className="block">
        <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} rounded="rounded-lg" />
      </Link>
      <div className="relative mt-2 pr-6">
        <Link href={link} title={video.title}>
          <h3 className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h3>
        </Link>
        <div className="mt-1 text-xs leading-[18px] text-muted">
          <ChannelName channel={video.channel} />
          <p>
            {formatViews(video.views)} • {formatAgo(video.publishedAt, now)}
          </p>
        </div>
        <VideoMenu
          videoId={video.id}
          channelId={video.channel.id}
          className="absolute -top-2 -right-3 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100"
        />
      </div>
    </div>
  );
}
