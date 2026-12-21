import Link from "next/link";
import Avatar from "@/components/Avatar";
import KeyMoments, { type Moment } from "@/components/search/KeyMoments";
import type { VideoCard } from "@/lib/videos";
import HoverPreview from "./HoverPreview";
import MembersOnly from "./MembersOnly";
import NotifyMe from "./NotifyMe";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import { premiereState } from "./premiere";
import { ChannelName, videoMeta } from "./VideoCard";
import VideoMenu from "./VideoMenu";

export default function VideoListItem({
  video,
  now,
  signedIn,
  description,
  badges = [],
  moments = [],
  showChannel = true,
  thumbClass = "w-[360px] max-w-[45%]",
}: {
  video: VideoCard;
  now: number;
  signedIn: boolean;
  description?: string | null;
  badges?: string[];
  moments?: Moment[];
  showChannel?: boolean;
  thumbClass?: string;
}) {
  const href = `/watch?v=${video.id}`;
  return (
    <Removable videoId={video.id} channelId={video.channel.id}>
      <div className="group flex gap-4">
        <Link href={href} className={`shrink-0 grow-0 basis-auto ${thumbClass}`}>
          <HoverPreview video={video} className="overflow-hidden rounded-xl">
            <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} live={video.live === "live"} premiere={premiereState(video, now)} />
          </HoverPreview>
        </Link>
        <div className="relative min-w-0 flex-1 pr-8">
          <Link href={href} title={video.title}>
            <h3 className="line-clamp-2 text-lg leading-[26px] font-normal">{video.title}</h3>
          </Link>
          <p className="text-xs leading-[18px] text-muted">{videoMeta(video, now)}</p>
          {showChannel && (
            <div className="flex items-center gap-2 py-3 text-xs leading-[18px] text-muted">
              <Link href={`/@${video.channel.handle}`} aria-label={video.channel.name}>
                <Avatar src={video.channel.avatar} name={video.channel.name} size={24} />
              </Link>
              <ChannelName channel={video.channel} />
            </div>
          )}
          {description && <p className={`line-clamp-2 text-xs leading-[18px] text-muted ${showChannel ? "" : "mt-2"}`}>{description}</p>}
          {(badges.length > 0 || video.membersOnly) && (
            <div className="mt-2 flex gap-1">
              {video.membersOnly && <MembersOnly />}
              {badges.map((b) => (
                <span key={b} className="rounded bg-chip px-1 text-xs leading-[18px] font-medium text-muted">
                  {b}
                </span>
              ))}
            </div>
          )}
          {moments.length > 0 && <KeyMoments videoId={video.id} moments={moments} />}
          {signedIn && premiereState(video, now) === "upcoming" && <NotifyMe videoId={video.id} initial={Boolean(video.reminded)} className="mt-3" />}
          <VideoMenu
            videoId={video.id}
            channelId={video.channel.id}
            signedIn={signedIn}
            className="absolute -top-2 right-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100"
          />
        </div>
      </div>
    </Removable>
  );
}
