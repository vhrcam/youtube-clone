import Link from "next/link";
import { CollabNames } from "@/components/channel/Collaborators";
import { Icon } from "@/components/icons";
import { formatAgoShort, formatCount } from "@/lib/format";
import type { VideoCard } from "@/lib/videos";
import { premiereMeta, premiereState } from "./premiere";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import VideoMenu from "./VideoMenu";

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
      <div className="group flex gap-2 max-[1000px]:flex-col">
        <Link href={link} className="w-[62.4%] shrink-0 max-[1000px]:w-full">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} rounded="rounded-lg" live={video.live === "live"} premiere={premiereState(video, now)} />
        </Link>
        <div className="relative min-w-0 flex-1 pr-6 max-[1000px]:pr-0">
          <Link href={link} title={video.title}>
            <h3 className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h3>
          </Link>
          <div className="mt-1 text-xs leading-[18px] text-muted max-[1000px]:space-y-0.5 max-[1000px]:pr-10">
            <CollabNames video={video} />
            {premiereMeta(video, now) ? (
              <p>{premiereMeta(video, now)}</p>
            ) : video.live === "live" ? (
              <p>{formatCount(video.watching ?? 0)} watching</p>
            ) : (
              <p className="flex items-center">
                <Icon name="playSmall" size={12} className="mr-0.5 shrink-0" />
                {formatCount(video.views)} • {video.live === "ended" ? "Streamed " : ""}
                {formatAgoShort(video.publishedAt, now)}
              </p>
            )}
          </div>
          <VideoMenu
            videoId={video.id}
            channelId={video.channel.id}
            signedIn={signedIn}
            className="absolute -top-2 -right-3 opacity-0 max-[1000px]:top-auto max-[1000px]:right-0 max-[1000px]:bottom-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100"
          />
        </div>
      </div>
    </Removable>
  );
}
