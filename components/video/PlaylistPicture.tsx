import Link from "next/link";
import { Icon } from "@/components/icons";
import { KINDS } from "@/components/playlist/labels";
import type { PlaylistCard } from "@/lib/playlists";

export default function PlaylistPicture({ playlist: p, square, className = "" }: { playlist: PlaylistCard; square?: boolean; className?: string }) {
  const { unit, icon } = KINDS[p.format ?? "playlist"];
  const src = p.image ?? p.thumbnail;
  return (
    <Link href={p.firstVideo ? `/watch?v=${p.firstVideo}&list=${p.id}` : `/playlist?list=${p.id}`} aria-label={`Play all: ${p.title}`} className={`block ${className}`}>
      <div className="mx-4 h-1 rounded-t-md bg-muted/30" />
      <div className="mx-2 h-1 rounded-t-md bg-muted/50" />
      <div className={`relative overflow-hidden rounded-xl bg-skeleton ${square && p.image ? "aspect-square" : "aspect-video"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image && <img src={p.image} alt="" loading="lazy" className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="" loading="lazy" className={`absolute inset-0 size-full ${p.image ? "object-contain" : "object-cover"}`} />}
        <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded px-1 text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.6)]">
          <Icon name={icon} size={16} />
          {`${p.count} ${unit}${p.count === 1 ? "" : "s"}`}
        </span>
        <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white group-hover:flex">
          <Icon name="playSmall" size={20} />
          Play all
        </span>
      </div>
    </Link>
  );
}
