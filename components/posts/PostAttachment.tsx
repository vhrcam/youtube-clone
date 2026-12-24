import Link from "next/link";
import { Icon } from "@/components/icons";
import { formatDuration, formatViews } from "@/lib/format";

type Attached = { title: string; thumbnail: string | null; channel: string } & ({ duration: number; views: number; count?: undefined } | { count: number });

function Body({ item }: { item: Attached }) {
  const list = item.count !== undefined;
  return (
    <>
      <span className="relative aspect-video w-[160px] shrink-0 overflow-hidden rounded-lg bg-chip">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.thumbnail && <img src={item.thumbnail} alt="" className="size-full object-cover" />}
        <span className="absolute right-1 bottom-1 flex items-center gap-1 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">
          {list && <Icon name="playlists" size={14} />}
          {list ? `${item.count} ${item.count === 1 ? "video" : "videos"}` : formatDuration(item.duration)}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm leading-5 font-medium">{item.title}</span>
        <span className="mt-1 block truncate text-xs leading-[18px] text-muted">{list ? `${item.channel} • Playlist` : item.channel}</span>
        {!list && <span className="block text-xs leading-[18px] text-muted">{formatViews(item.views)}</span>}
      </span>
    </>
  );
}

export default function PostAttachment({ item, href, onRemove }: { item: Attached; href?: string; onRemove?: () => void }) {
  const box = "flex gap-3 rounded-xl border border-divider p-2";
  if (href) {
    return (
      <Link href={href} className={`${box} hover:bg-hover`}>
        <Body item={item} />
      </Link>
    );
  }
  return (
    <div className={box}>
      <Body item={item} />
      <button aria-label="Remove video" onClick={onRemove} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-hover">
        <Icon name="close" size={20} />
      </button>
    </div>
  );
}
