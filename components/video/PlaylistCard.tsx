import Link from "next/link";
import { KINDS, VIS } from "@/components/playlist/labels";
import { formatUpdated } from "@/lib/format";
import type { PlaylistCard as Card } from "@/lib/playlists";
import PlaylistPicture from "./PlaylistPicture";

type Props = { playlist: Card; by?: "owner" | "visibility"; square?: boolean; now?: number };

export default function PlaylistCard({ playlist: p, by, square, now }: Props) {
  const href = `/playlist?list=${p.id}`;
  const { name, full } = KINDS[p.format ?? "playlist"];
  const updated = now ? formatUpdated(p.updatedAt, now) : null;
  return (
    <div className="group min-w-0 text-sm leading-5 text-muted">
      <PlaylistPicture playlist={p} square={square} />
      <Link href={href} title={p.title} className="text-text">
        <h3 translate={p.kind === "custom" ? "no" : undefined} className="mt-3 line-clamp-2 text-base leading-[22px] font-medium">
          {p.title}
        </h3>
      </Link>
      <p className="flex gap-2">
        {by === "owner" && p.owner.handle && (
          <Link translate="no" href={`/@${p.owner.handle}`} className="truncate hover:text-text">
            {p.owner.name}
          </Link>
        )}
        {by === "visibility" && <span>{VIS[p.visibility].label}</span>}
        {name && <span>{name}</span>}
      </p>
      {updated && <p>{updated}</p>}
      <Link href={href} className="block hover:text-text">
        {full}
      </Link>
    </div>
  );
}
