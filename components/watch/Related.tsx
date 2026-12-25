"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import CompactVideo from "@/components/video/CompactVideo";
import { CompactMix } from "@/components/video/MixCard";
import { loadRelated } from "@/lib/actions/watch";
import type { RelatedFilter } from "@/lib/feed";
import type { MixCard } from "@/lib/mixes";
import type { VideoCard } from "@/lib/videos";

const FIRST = 8;
const GRID = "max-[1000px]:grid max-[1000px]:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] max-[1000px]:gap-x-4 max-[1000px]:gap-y-6";

type Page = { items: VideoCard[]; next: string | null };

type Props = { videoId: string; channelName: string; initial: Page; now: number; signedIn: boolean; mix?: MixCard | null };

export default function Related({ videoId, channelName, initial, now, signedIn, mix }: Props) {
  const [filter, setFilter] = useState<RelatedFilter>("all");
  const [page, setPage] = useState<Page | null>(initial);
  const [expanded, setExpanded] = useState(false);
  const wanted = useRef<RelatedFilter>("all");
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const next = page?.next ?? null;

  const chips: [RelatedFilter, string][] = [
    ["all", "All"],
    ["channel", `From ${channelName}`],
    ["related", "Related"],
    ["recent", "Recently uploaded"],
    ["watched", "Watched"],
  ];

  const pick = (value: RelatedFilter) => {
    if (value === filter) return;
    wanted.current = value;
    setFilter(value);
    setPage(null);
    setExpanded(false);
    loadRelated(videoId, value, null).then((p) => wanted.current === value && setPage(p));
  };

  const load = () => {
    if (loading.current || !next) return;
    loading.current = true;
    const value = wanted.current;
    loadRelated(videoId, value, next)
      .then((p) => {
        if (wanted.current !== value) return;
        setPage((old) => old && { items: [...old.items, ...p.items.filter((v) => !old.items.some((o) => o.id === v.id))], next: p.next });
      })
      .finally(() => (loading.current = false));
  };
  const onEnd = useEffectEvent(load);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onEnd(), { rootMargin: "800px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [videoId, next]);

  const cells = (page?.items ?? []).map((video) => <CompactVideo key={video.id} video={video} now={now} signedIn={signedIn} />);
  if (mix && filter === "all" && cells.length) cells.splice(1, 0, <CompactMix key="mix" mix={mix} />);

  return (
    <div>
      {signedIn && (
        <div className="no-scrollbar mb-3 flex gap-3 overflow-x-auto">
          {chips.map(([value, label]) => (
            <button
              key={value}
              onClick={() => pick(value)}
              className={`h-8 shrink-0 rounded-lg px-3 text-sm leading-8 font-medium whitespace-nowrap ${
                value === filter ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {page === null ? (
        <div className={`max-[1000px]:space-y-0 space-y-2 ${GRID}`}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-3 max-[1000px]:flex-col max-[1000px]:gap-2">
              <div className="aspect-video w-[62.4%] shrink-0 rounded-lg bg-skeleton max-[1000px]:w-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 rounded bg-skeleton" />
                <div className="h-4 w-2/3 rounded bg-skeleton" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={GRID}>
          {cells.map((cell, i) => (
            <div key={cell.key} className={`mb-2 max-[1000px]:mb-0 ${i >= FIRST && !expanded ? "max-[1000px]:hidden" : ""}`}>
              {cell}
            </div>
          ))}
        </div>
      )}
      {(next || (!expanded && cells.length > FIRST)) && (
        <button
          onClick={() => (expanded ? load() : setExpanded(true))}
          className="mt-6 h-10 w-full rounded-full border border-outline text-sm font-medium text-blue hover:border-transparent hover:bg-blue-hover min-[1000px]:hidden"
        >
          Show more
        </button>
      )}
      <div ref={sentinel} className="max-[1000px]:hidden" />
    </div>
  );
}
