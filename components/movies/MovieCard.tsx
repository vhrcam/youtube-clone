import Link from "next/link";
import { ProgressBar } from "@/components/video/Thumbnail";
import type { MovieCard as Card } from "@/lib/movies";
import { fromPrice, timeLeft } from "@/lib/movieTypes";
import { formatMoney } from "@/lib/supers";

export default function MovieCard({ movie: v, now }: { movie: Card; now: number }) {
  const price = fromPrice(v.movie);
  const badge = v.owned ? (v.owned.until ? timeLeft(v.owned.until, now) : "Purchased") : price == null ? "Free with ads" : `From ${formatMoney(price)}`;
  return (
    <Link href={`/watch?v=${v.id}`} title={v.title} className="block min-w-0">
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-skeleton">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={v.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
        <span className="absolute bottom-2 left-2 rounded px-1.5 py-px text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.7)]">{badge}</span>
        <ProgressBar progress={v.owned || price == null ? v.progress : null} />
      </div>
      <h3 translate="no" className="mt-3 line-clamp-2 text-base leading-[22px] font-medium">{v.title}</h3>
      <p className="mt-0.5 truncate text-sm leading-5 text-muted">{`${v.movie.rating} • ${v.movie.genre} • ${v.movie.year}`}</p>
    </Link>
  );
}
