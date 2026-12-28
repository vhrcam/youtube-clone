import Link from "next/link";
import HoverPreview from "@/components/video/HoverPreview";
import Thumbnail from "@/components/video/Thumbnail";
import { ChannelName } from "@/components/video/VideoCard";
import VideoMenu from "@/components/video/VideoMenu";
import type { VideoCard } from "@/lib/videos";

export default function HypeCard({ video, rank, signedIn, list }: { video: VideoCard; rank: number; signedIn: boolean; list?: string }) {
  const href = `/watch?v=${video.id}${list ? `&list=${list}` : ""}`;
  return (
    <div className="group relative min-w-0">
      <Link href={href} className="block">
        <HoverPreview video={video} className="overflow-hidden rounded-lg">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} />
        </HoverPreview>
      </Link>
      <div className="mt-2 flex">
        <div className="min-w-0 flex-1 pr-6">
          <Link href={href} title={video.title}>
            <h3 translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h3>
          </Link>
          <div className="mt-1 text-xs leading-[18px] text-muted">
            <ChannelName channel={video.channel} />
            <p className="font-medium">#{rank} hyped</p>
          </div>
        </div>
        <VideoMenu videoId={video.id} channelId={video.channel.id} signedIn={signedIn} className="relative -mt-2 -mr-3 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100" />
      </div>
    </div>
  );
}
