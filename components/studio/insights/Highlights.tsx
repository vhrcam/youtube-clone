import Link from "next/link";
import type { Shelf } from "@/lib/highlights";

export default function Highlights({ shelves }: { shelves: Shelf[] }) {
  return shelves.map((shelf) => (
    <section key={shelf.title}>
      <h2 className="mb-3 text-[17px] font-medium">{shelf.title}</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
        {shelf.cards.map((card) => (
          <Link key={card.title} href={card.href} className="flex flex-col rounded-lg border border-studio-border bg-studio-card p-4 hover:border-muted">
            <span className="text-xs text-muted">{card.title}</span>
            <span className="mt-1 text-[15px] leading-[22px] font-medium">{card.text}</span>
            <span className="flex-1" />
            {card.video && (
              <span className="mt-4 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.video.thumbnail} alt="" className={`h-[50px] shrink-0 rounded-sm object-cover ${card.video.short ? "w-7" : "w-[89px]"}`} />
                <span className="line-clamp-2 min-w-0 text-[13px] leading-[18px]">{card.video.title}</span>
              </span>
            )}
            {card.bars && (
              <span className="mt-4 space-y-2 text-xs">
                {card.bars.map((b) => (
                  <span key={b.label} className="block">
                    <span className="flex justify-between gap-2">
                      <span className="truncate text-muted">{b.label}</span>
                      <span className="tabular-nums">{Math.round(b.share * 100)}%</span>
                    </span>
                    <span className="mt-1 block h-1 rounded-full bg-studio-bg">
                      <span className="block h-full rounded-full bg-[var(--viz-1)]" style={{ width: `${b.share * 100}%` }} />
                    </span>
                  </span>
                ))}
              </span>
            )}
          </Link>
        ))}
      </div>
    </section>
  ));
}
