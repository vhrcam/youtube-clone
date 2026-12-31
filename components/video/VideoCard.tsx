import Link from "next/link";
import { CollabAvatars, CollabNames } from "@/components/channel/Collaborators";
import { formatAgoShort, formatViews } from "@/lib/format";
import type { VideoCard as Card } from "@/lib/videos";
import AccessBadge from "./AccessBadge";
import HoverPreview from "./HoverPreview";
import NotifyMe from "./NotifyMe";
import { premiereState } from "./premiere";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import VideoMenu from "./VideoMenu";
import VideoStats from "./VideoStats";

export { default as ChannelName } from "./ChannelName";

export default function VideoCard({ video, now, signedIn, showChannel = true }: { video: Card; now: number; signedIn: boolean; showChannel?: boolean }) {
  const href = `/watch?v=${video.id}`;
  return (
    <Removable videoId={video.id} channelId={video.channel.id}>
      <div className="relative min-w-0">
        <Link href={href} className="block">
          <HoverPreview video={video} className="overflow-hidden rounded-xl">
            <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} live={video.live === "live"} premiere={premiereState(video, now)} />
          </HoverPreview>
        </Link>
        <div className="mt-3 flex">
          {showChannel && <CollabAvatars video={video} className="mr-3" />}
          <div className="min-w-0 flex-1 pr-6">
            <Link href={href} title={video.title}>
              <h3 translate="no" className="line-clamp-2 text-base leading-[22px] font-medium">{video.title}</h3>
            </Link>
            <div className="mt-1 text-sm leading-5 text-muted">
              {(showChannel || video.collaborators) && <CollabNames video={video} />}
              <VideoStats video={video} now={now} />
            </div>
            <AccessBadge video={video} className="mt-1" />
            {signedIn && premiereState(video, now) === "upcoming" && <NotifyMe videoId={video.id} initial={Boolean(video.reminded)} className="mt-2" />}
          </div>
          <VideoMenu videoId={video.id} channelId={video.channel.id} signedIn={signedIn} kids={video.kids} className="relative -mt-1.5 -mr-2.5" />
        </div>
      </div>
    </Removable>
  );
}

export function ShortsCard({ video, signedIn, now }: { video: Card; signedIn: boolean; now?: number }) {
  return (
    <Removable videoId={video.id} channelId={video.channel.id} vertical>
      <div className="relative min-w-0">
        <Link href={`/shorts/${video.id}`} tabIndex={-1} aria-hidden className="block">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={null} vertical badge={false} />
        </Link>
        <div className="mt-2 flex">
          <Link href={`/shorts/${video.id}`} className="min-w-0 flex-1" title={video.title}>
            <h3 translate="no" className="line-clamp-2 text-base leading-[22px] font-medium">{video.title}</h3>
            <p className="mt-1 text-sm leading-5 text-muted">
              {[!video.membersOnly && formatViews(video.views), now != null && formatAgoShort(video.publishedAt, now)].filter(Boolean).join(" · ")}
            </p>
          </Link>
          <VideoMenu short videoId={video.id} channelId={video.channel.id} signedIn={signedIn} kids={video.kids} />
        </div>
      </div>
    </Removable>
  );
}
