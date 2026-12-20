import Link from "next/link";
import { Icon } from "@/components/icons";
import type { ChartCard as Card } from "@/lib/charts";

export default function ChartCard({ chart }: { chart: Card }) {
  const href = `/playlist?list=${chart.id}`;
  const play = chart.firstVideo ? `/watch?v=${chart.firstVideo}&list=${chart.id}` : href;
  return (
    <div className="group min-w-0">
      <Link href={play} className="block" aria-label={`Play all: ${chart.title}`}>
        <div className="mx-4 h-1 rounded-t-md bg-muted/30" />
        <div className="mx-2 h-1 rounded-t-md bg-muted/50" />
        <div className="relative aspect-video overflow-hidden rounded-lg bg-skeleton">
          {chart.thumbnail && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={chart.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          )}
          <span className="absolute right-1 bottom-1 flex items-center gap-1 rounded px-1 text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.6)]">
            <Icon name="playlists" size={16} />
            {chart.count} {chart.count === 1 ? "video" : "videos"}
          </span>
          <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white group-hover:flex">
            <Icon name="playSmall" size={20} />
            Play all
          </span>
        </div>
      </Link>
      <Link href={href} title={chart.title}>
        <h3 className="mt-2 line-clamp-2 text-sm leading-5 font-medium">{chart.title}</h3>
      </Link>
      <Link href="/feed/charts" className="mt-1 block text-xs leading-[18px] text-muted hover:text-text">
        YouTube Charts
      </Link>
    </div>
  );
}
