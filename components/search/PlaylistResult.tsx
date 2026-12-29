import Link from "next/link";
import { Icon } from "@/components/icons";
import { formatDuration } from "@/lib/format";
import type { PlaylistCard } from "@/lib/playlists";

export default function PlaylistResult({ playlist: p, videos }: { playlist: PlaylistCard; videos: { id: string; title: string; duration: number }[] }) {
  const href = `/playlist?list=${p.id}`;
  const play = p.firstVideo ? `/watch?v=${p.firstVideo}&list=${p.id}` : href;
  return (
    <div className="flex gap-4">
      <Link href={play} aria-label={`Play all: ${p.title}`} className="group w-[360px] max-w-[45%] shrink-0">
        <div className="mx-4 h-1 rounded-t-md bg-muted/30" />
        <div className="mx-2 h-1 rounded-t-md bg-muted/50" />
        <div className="relative aspect-video overflow-hidden rounded-xl bg-skeleton">
          {p.thumbnail && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          )}
          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded px-1 text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.6)]">
            <Icon name="playlists" size={16} />
            {`${p.count} video${p.count === 1 ? "" : "s"}`}
          </span>
          <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white group-hover:flex">
            <Icon name="playSmall" size={20} />
            Play all
          </span>
        </div>
      </Link>
      <div className="min-w-0 flex-1 pt-2">
        <Link href={play} title={p.title}>
          <h3 translate="no" className="line-clamp-2 text-lg leading-[26px] font-normal">{p.title}</h3>
        </Link>
        <p className="truncate text-xs leading-[18px] text-muted">
          {p.owner.handle ? (
            <Link translate="no" href={`/@${p.owner.handle}`} className="hover:text-text">
              {p.owner.name}
            </Link>
          ) : (
            p.owner.name
          )}
          {" • Playlist"}
        </p>
        <ul className="mt-3">
          {videos.map((v) => (
            <li key={v.id}>
              <Link href={`/watch?v=${v.id}&list=${p.id}`} className="flex gap-1.5 text-xs leading-[18px] text-muted hover:text-text">
                <span translate="no" className="truncate">{v.title}</span>
                <span className="shrink-0">{`· ${formatDuration(v.duration)}`}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href={href} className="mt-3 inline-block text-xs leading-[18px] font-medium text-muted hover:text-text">
          View full playlist
        </Link>
      </div>
    </div>
  );
}
