"use client";

import { useEffect, useRef, useState } from "react";
import CompactVideo from "@/components/video/CompactVideo";
import { CompactMix } from "@/components/video/MixCard";
import { loadRelated } from "@/lib/actions/watch";
import type { RelatedFilter } from "@/lib/feed";
import type { MixCard } from "@/lib/mixes";
import type { VideoCard } from "@/lib/videos";

type Page = { items: VideoCard[]; next: string | null };

type Props = { videoId: string; channelName: string; initial: Page; now: number; signedIn: boolean; mix?: MixCard | null };

export default function Related({ videoId, channelName, initial, now, signedIn, mix }: Props) {
  const [filter, setFilter] = useState<RelatedFilter>("all");
  const [page, setPage] = useState<Page | null>(initial);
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
    loadRelated(videoId, value, null).then((p) => wanted.current === value && setPage(p));
  };

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loading.current) return;
        loading.current = true;
        const value = wanted.current;
        loadRelated(videoId, value, next)
          .then((p) => {
            if (wanted.current !== value) return;
            setPage((old) => old && { items: [...old.items, ...p.items.filter((v) => !old.items.some((o) => o.id === v.id))], next: p.next });
          })
          .finally(() => (loading.current = false));
      },
      { rootMargin: "800px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [videoId, next]);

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
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-2">
              <div className="aspect-video w-[62.4%] shrink-0 rounded-lg bg-skeleton" />
              <div className="flex-1 space-y-2">
                <div className="h-4 rounded bg-skeleton" />
                <div className="h-4 w-2/3 rounded bg-skeleton" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        page.items.map((video, i) => (
          <div key={video.id} className="mb-2">
            <CompactVideo video={video} now={now} signedIn={signedIn} thumbClass="w-[62.4%]" />
            {i === 0 && mix && filter === "all" && <CompactMix mix={mix} thumbClass="w-[62.4%]" />}
          </div>
        ))
      )}
      <div ref={sentinel} />
    </div>
  );
}
