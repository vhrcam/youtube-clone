import Link from "next/link";
import { CollabNames } from "@/components/channel/Collaborators";
import type { VideoCard } from "@/lib/videos";
import HoverPreview from "./HoverPreview";
import MembersOnly from "./MembersOnly";
import { premiereState } from "./premiere";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import VideoMenu from "./VideoMenu";
import VideoStats from "./VideoStats";

export default function SmallCard({ video, now, signedIn, showChannel = true, href = `/watch?v=${video.id}` }: { video: VideoCard; now: number; signedIn: boolean; showChannel?: boolean; href?: string }) {
  return (
    <Removable videoId={video.id} channelId={video.channel.id}>
      <Link href={href} className="block">
        <HoverPreview video={video} className="overflow-hidden rounded-lg">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} rounded="rounded-lg" live={video.live === "live"} premiere={premiereState(video, now)} />
        </HoverPreview>
      </Link>
      <div className="relative mt-2 pr-7">
        <Link href={href} title={video.title}>
          <h3 translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h3>
        </Link>
        <div className="mt-0.5 text-xs leading-[18px] text-muted">
          {(showChannel || video.collaborators) && <CollabNames video={video} />}
          <VideoStats video={video} now={now} />
        </div>
        {video.membersOnly && <MembersOnly className="mt-1" />}
        <VideoMenu videoId={video.id} channelId={video.channel.id} signedIn={signedIn} kids={video.kids} className="absolute -top-1.5 -right-2" />
      </div>
    </Removable>
  );
}
