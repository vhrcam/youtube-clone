import Link from "next/link";
import { CollabAvatars, CollabNames } from "@/components/channel/Collaborators";
import { formatAgo, formatAgoShort, formatCount, formatViews } from "@/lib/format";
import type { VideoCard as Card } from "@/lib/videos";
import HoverPreview from "./HoverPreview";
import MembersOnly from "./MembersOnly";
import NotifyMe from "./NotifyMe";
import { premiereMeta, premiereState } from "./premiere";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import VideoMenu from "./VideoMenu";

export { default as ChannelName } from "./ChannelName";

export const videoMeta = (video: Card, now: number) =>
  premiereMeta(video, now) ??
  (video.live === "live"
    ? `${formatCount(video.watching ?? 0)} watching`
    : `${formatViews(video.views)} • ${video.live === "ended" ? "Streamed " : ""}${formatAgo(video.publishedAt, now)}`);

export default function VideoCard({ video, now, signedIn, showChannel = true }: { video: Card; now: number; signedIn: boolean; showChannel?: boolean }) {
  const href = `/watch?v=${video.id}`;
  return (
    <Removable videoId={video.id} channelId={video.channel.id}>
      <div className="group relative min-w-0">
        <Link href={href} className="block">
          <HoverPreview video={video} className="overflow-hidden rounded-xl">
            <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} live={video.live === "live"} premiere={premiereState(video, now)} />
          </HoverPreview>
        </Link>
        <div className="mt-3 flex">
          {showChannel && <CollabAvatars video={video} className="mr-3" />}
          <div className="min-w-0 flex-1 pr-6">
            <Link href={href} title={video.title}>
              <h3 className="line-clamp-2 text-base leading-[22px] font-medium">{video.title}</h3>
            </Link>
            <div className="mt-1 text-sm leading-5 text-muted">
              {(showChannel || video.collaborators) && <CollabNames video={video} />}
              <p>{videoMeta(video, now)}</p>
            </div>
            {video.membersOnly && <MembersOnly className="mt-1" />}
            {signedIn && premiereState(video, now) === "upcoming" && <NotifyMe videoId={video.id} initial={Boolean(video.reminded)} className="mt-2" />}
          </div>
          <VideoMenu videoId={video.id} channelId={video.channel.id} signedIn={signedIn} className="relative -mt-2 -mr-3 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100" />
        </div>
      </div>
    </Removable>
  );
}

export function ShortsCard({ video, signedIn, now }: { video: Card; signedIn: boolean; now?: number }) {
  return (
    <Removable videoId={video.id} channelId={video.channel.id} vertical>
      <div className="group relative min-w-0">
        <Link href={`/shorts/${video.id}`} className="block">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={null} vertical badge={false} />
        </Link>
        <div className="mt-2 flex">
          <Link href={`/shorts/${video.id}`} className="min-w-0 flex-1 pr-2" title={video.title}>
            <h3 className="line-clamp-2 text-base leading-[22px] font-medium">{video.title}</h3>
            <p className="mt-0.5 text-sm leading-5 text-muted">
              {formatViews(video.views)}
              {now != null && ` • ${formatAgoShort(video.publishedAt, now)}`}
            </p>
          </Link>
          <VideoMenu short videoId={video.id} channelId={video.channel.id} signedIn={signedIn} className="relative -mt-2 -mr-3 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100" />
        </div>
      </div>
    </Removable>
  );
}
