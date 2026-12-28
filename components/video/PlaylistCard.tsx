import Link from "next/link";
import { Icon } from "@/components/icons";
import type { PlaylistCard as Card } from "@/lib/playlists";

export default function PlaylistCard({ playlist, showOwner = false, unit = "video" }: { playlist: Card; showOwner?: boolean; unit?: "video" | "episode" | "lesson" }) {
  const href = `/playlist?list=${playlist.id}`;
  const play = playlist.firstVideo ? `/watch?v=${playlist.firstVideo}&list=${playlist.id}` : href;
  return (
    <div className="group min-w-0">
      <Link href={play} className="block" aria-label={`Play all: ${playlist.title}`}>
        <div className="mx-4 h-1 rounded-t-md bg-muted/30" />
        <div className="mx-2 h-1 rounded-t-md bg-muted/50" />
        <div className="relative aspect-video overflow-hidden rounded-xl bg-skeleton">
          {playlist.thumbnail && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={playlist.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          )}
          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded px-1 text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.6)]">
            <Icon name="playlists" size={16} />
            {playlist.count} {unit}
            {playlist.count === 1 ? "" : "s"}
          </span>
          <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white group-hover:flex">
            <Icon name="playSmall" size={20} />
            Play all
          </span>
        </div>
      </Link>
      <Link href={href} title={playlist.title}>
        <h3 translate={playlist.kind === "custom" ? "no" : undefined} className="mt-3 line-clamp-2 text-base leading-[22px] font-medium">{playlist.title}</h3>
      </Link>
      {showOwner && playlist.owner.handle && (
        <Link translate="no" href={`/@${playlist.owner.handle}`} className="block text-sm leading-5 text-muted hover:text-text">
          {playlist.owner.name}
        </Link>
      )}
      <Link href={href} className="block text-sm leading-5 text-muted hover:text-text">
        View full playlist
      </Link>
    </div>
  );
}
