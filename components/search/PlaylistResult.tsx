import Link from "next/link";
import { KINDS } from "@/components/playlist/labels";
import PlaylistPicture from "@/components/video/PlaylistPicture";
import { formatDuration, formatUpdated } from "@/lib/format";
import type { PlaylistFound } from "@/lib/playlists";

export default function PlaylistResult({ playlist: p, videos, now }: PlaylistFound & { now: number }) {
  const { name, full } = KINDS[p.format ?? "playlist"];
  const updated = formatUpdated(p.updatedAt, now);
  return (
    <div className="flex gap-4">
      <PlaylistPicture playlist={p} className="group w-[360px] max-w-[45%] shrink-0" />
      <div className="min-w-0 flex-1 pt-2 text-xs leading-[18px] text-muted">
        <Link href={p.firstVideo ? `/watch?v=${p.firstVideo}&list=${p.id}` : `/playlist?list=${p.id}`} title={p.title} className="text-text">
          <h3 translate="no" className="line-clamp-2 text-lg leading-[26px] font-normal">
            {p.title}
          </h3>
        </Link>
        <p className="flex gap-2">
          {p.owner.handle ? (
            <Link translate="no" href={`/@${p.owner.handle}`} className="truncate hover:text-text">
              {p.owner.name}
            </Link>
          ) : (
            <span translate="no" className="truncate">
              {p.owner.name}
            </span>
          )}
          {name && <span>{name}</span>}
        </p>
        {updated && <p>{updated}</p>}
        <ul className="mt-3">
          {videos.map((v) => (
            <li key={v.id}>
              <Link href={`/watch?v=${v.id}&list=${p.id}`} className="flex gap-1.5 hover:text-text">
                <span translate="no" className="truncate">{v.title}</span>
                <span className="shrink-0">{`· ${formatDuration(v.duration)}`}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href={`/playlist?list=${p.id}`} className="inline-block font-medium hover:text-text">
          {full}
        </Link>
        {p.description && (
          <p translate="no" className="line-clamp-2">
            {p.description}
          </p>
        )}
      </div>
    </div>
  );
}
