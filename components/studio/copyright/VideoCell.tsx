import Link from "next/link";
import { formatDuration } from "@/lib/format";

export default function VideoCell({ title, by, href, thumbnail, duration, children }: { title: string; by?: string; href?: string; thumbnail?: string | null; duration?: number; children?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 gap-4">
      <span className="relative block h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg bg-chip">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumbnail && <img src={thumbnail} alt="" className="size-full object-cover" />}
        {duration != null && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs font-medium text-white">{formatDuration(duration)}</span>}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        {href ? (
          <Link href={href} target="_blank" className="line-clamp-2 font-medium hover:underline">
            {title}
          </Link>
        ) : (
          <p className="line-clamp-2 font-medium">{title}</p>
        )}
        {by && <p className="mt-0.5 truncate text-xs text-muted">{`by ${by}`}</p>}
        {children}
      </div>
    </div>
  );
}
