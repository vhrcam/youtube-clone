import Link from "next/link";
import { CollabAvatars, CollabNames } from "@/components/channel/Collaborators";
import KeyMoments, { type Moment } from "@/components/search/KeyMoments";
import type { VideoCard } from "@/lib/videos";
import AccessBadge from "./AccessBadge";
import HoverPreview from "./HoverPreview";
import NotifyMe from "./NotifyMe";
import Removable from "./Removable";
import Thumbnail from "./Thumbnail";
import { premiereState } from "./premiere";
import VideoMenu from "./VideoMenu";
import { rowMeta } from "./VideoStats";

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
      <div className="flex gap-4">
        <Link href={href} className={`shrink-0 grow-0 basis-auto ${thumbClass}`}>
          <HoverPreview video={video} className="overflow-hidden rounded-xl">
            <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} live={video.live === "live"} premiere={premiereState(video, now)} />
          </HoverPreview>
        </Link>
        <div className="relative min-w-0 flex-1 pr-8">
          <Link href={href} title={video.title}>
            <h3 translate="no" className="line-clamp-2 text-lg leading-[26px] font-normal">{video.title}</h3>
          </Link>
          <p className="text-xs leading-[18px] text-muted">{rowMeta(video, now)}</p>
          {(showChannel || video.collaborators) && (
            <div className="flex items-center gap-2 py-3 text-xs leading-[18px] text-muted">
              <CollabAvatars video={video} size={video.collaborators ? 36 : 24} row />
              <CollabNames video={video} />
            </div>
          )}
          {description && <p className={`line-clamp-2 text-xs leading-[18px] text-muted ${showChannel ? "" : "mt-2"}`}>{description}</p>}
          {(badges.length > 0 || video.membersOnly || video.paid) && (
            <div className="mt-2 flex gap-1">
              <AccessBadge video={video} />
              {badges.map((b) => (
                <span key={b} className={`rounded px-1 text-xs leading-[18px] font-medium text-muted ${b === "New" ? "pl-0" : "bg-chip"}`}>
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
            kids={video.kids}
            className="absolute -top-2 right-0"
          />
        </div>
      </div>
    </Removable>
  );
}
