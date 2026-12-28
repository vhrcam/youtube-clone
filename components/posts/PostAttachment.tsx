import Link from "next/link";
import { Icon } from "@/components/icons";
import VideoMenu from "@/components/video/VideoMenu";
import { publishedAgo } from "@/components/video/VideoStats";
import { formatCount, formatDuration, formatViews } from "@/lib/format";
import type { PickerVideo } from "@/lib/picker";
import type { Post } from "@/lib/posts";

const TITLE = "line-clamp-1 text-base leading-[22px] max-sm:line-clamp-2 max-sm:text-sm max-sm:leading-5";
const LINE = "flex min-w-0 items-center text-xs leading-[18px] text-muted";

function Picture({ src, label, list = false }: { src: string | null; label: string; list?: boolean }) {
  return (
    <span className="relative block aspect-video w-[210px] shrink-0 overflow-hidden rounded-lg bg-chip max-sm:w-[140px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" className="size-full object-cover" />}
      <span className="absolute right-1 bottom-1 flex items-center gap-1 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">
        {list && <Icon name="playlists" size={14} />}
        {label}
      </span>
    </span>
  );
}

export function PostVideo({ video, now, signedIn }: { video: NonNullable<Post["video"]>; now: number; signedIn: boolean }) {
  const href = video.isShort ? `/shorts/${video.id}` : `/watch?v=${video.id}`;
  return (
    <div className="flex gap-2 p-2">
      <Link href={href} tabIndex={-1} aria-hidden className="self-start">
        <Picture src={video.thumbnail} label={formatDuration(video.duration)} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link translate="no" href={href} className={TITLE}>
          {video.title}
        </Link>
        <p className={LINE} suppressHydrationWarning>
          <Link href={`/@${video.channel.handle}`} className="mr-2 flex min-w-0 items-center gap-1 hover:text-text">
            <span translate="no" className="truncate">{video.channel.name}</span>
            {video.channel.verified && <Icon name="verified" size={14} className="shrink-0" />}
          </Link>
          <span className="shrink-0">{`${video.views ? formatCount(video.views) : "No views"} • ${publishedAgo(video, now)}`}</span>
        </p>
        <Link translate="no" href={href} tabIndex={-1} aria-hidden className="mt-2 line-clamp-2 text-xs leading-[18px] text-muted">
          {video.description}
        </Link>
      </div>
      <VideoMenu videoId={video.id} channelId={video.channel.id} signedIn={signedIn} short={video.isShort} kids={video.kids} className="relative -mt-2 -mr-2 shrink-0" />
    </div>
  );
}

export function PostPlaylist({ playlist }: { playlist: NonNullable<Post["playlist"]> }) {
  return (
    <Link href={`/playlist?list=${playlist.id}`} className="flex gap-2 p-2">
      <Picture list src={playlist.thumbnail} label={`${playlist.count} ${playlist.count === 1 ? "video" : "videos"}`} />
      <span className="min-w-0 flex-1">
        <span translate="no" className={TITLE}>{playlist.title}</span>
        <span className={LINE}>{playlist.channel} • Playlist</span>
      </span>
    </Link>
  );
}

export function PickedVideo({ video, onRemove }: { video: PickerVideo; onRemove: () => void }) {
  return (
    <div className="flex gap-2 rounded-xl border border-outline p-2">
      <Picture src={video.thumbnail} label={formatDuration(video.duration)} />
      <div className="min-w-0 flex-1">
        <p translate="no" className={TITLE}>{video.title}</p>
        <p className={LINE}>
          {video.channel} • {formatViews(video.views)}
        </p>
      </div>
      <button type="button" aria-label="Remove video" onClick={onRemove} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-hover">
        <Icon name="close" size={20} />
      </button>
    </div>
  );
}
