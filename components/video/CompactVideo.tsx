import Link from "next/link";
import { CollabNames } from "@/components/channel/Collaborators";
import type { VideoCard } from "@/lib/videos";
import { premiereState } from "./premiere";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import VideoMenu from "./VideoMenu";
import VideoStats from "./VideoStats";

const WEEK = 7 * 86_400_000;

export default function CompactVideo({
  video,
  now,
  signedIn,
  href,
}: {
  video: VideoCard;
  now: number;
  signedIn: boolean;
  href?: string;
}) {
  const link = href ?? `/watch?v=${video.id}`;
  return (
    <Removable videoId={video.id} channelId={video.channel.id}>
      <div className="group relative flex gap-3 max-[1000px]:flex-col max-[1000px]:gap-2">
        <Link href={link} className="w-[62.4%] shrink-0 max-[1000px]:w-full">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} rounded="rounded-lg" live={video.live === "live"} premiere={premiereState(video, now)} fresh={video.live !== "live" && now - video.publishedAt < WEEK && now > video.publishedAt} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={link} title={video.title}>
            <h3 translate="no" className="line-clamp-2 text-sm leading-5 font-medium min-[1280px]:line-clamp-3">{video.title}</h3>
          </Link>
          <div className="mt-0.5 space-y-0.5 text-xs leading-[18px] text-muted max-[1000px]:mt-1 max-[1000px]:pr-10">
            <CollabNames video={video} />
            <VideoStats video={video} now={now} />
          </div>
          <VideoMenu
            videoId={video.id}
            channelId={video.channel.id}
            signedIn={signedIn}
            kids={video.kids}
            className="absolute right-0 bottom-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100"
          />
        </div>
      </div>
    </Removable>
  );
}
