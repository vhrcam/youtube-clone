"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CollabNames } from "@/components/channel/Collaborators";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import AccessBadge from "@/components/video/AccessBadge";
import { ShortsCard } from "@/components/video/VideoCard";
import Thumbnail from "@/components/video/Thumbnail";
import VideoMenu from "@/components/video/VideoMenu";
import { loadHistory, removeHistoryItem } from "@/lib/actions/history";
import { formatCount, formatViews } from "@/lib/format";
import type { HistoryItem } from "@/lib/history";

type Block = HistoryItem | HistoryItem[];

function groups(items: HistoryItem[]) {
  const out: { day: string; blocks: Block[] }[] = [];
  for (const item of items) {
    let group = out[out.length - 1];
    if (!group || group.day !== item.day) out.push((group = { day: item.day, blocks: [] }));
    if (!item.isShort) group.blocks.push(item);
    else {
      const shelf = group.blocks.find((b): b is HistoryItem[] => Array.isArray(b));
      if (shelf) shelf.push(item);
      else group.blocks.push([item]);
    }
  }
  return out;
}

function Row({ video, onRemove }: { video: HistoryItem; onRemove: () => void }) {
  const href = `/watch?v=${video.id}`;
  return (
    <div className="group relative flex gap-4">
      <Link href={href} className="w-[246px] max-w-[40%] shrink-0">
        <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} />
      </Link>
      <div className="min-w-0 flex-1 pr-[88px]">
        <Link href={href} title={video.title}>
          <h3 translate="no" className="line-clamp-2 text-lg leading-[26px]">{video.title}</h3>
        </Link>
        <div className="flex min-w-0 items-center gap-2 text-xs leading-[18px] text-muted">
          <CollabNames video={video} className="min-w-0" />
          <span aria-label={formatViews(video.views)} className="flex shrink-0 items-center gap-1">
            <Icon name="playSmall" size={12} />
            {formatCount(video.views)}
          </span>
        </div>
        <AccessBadge video={video} className="mt-1" />
        {video.description && <p translate="no" className="mt-2 line-clamp-2 text-xs leading-[18px] whitespace-pre-line text-muted">{video.description}</p>}
      </div>
      <div className="absolute -top-2 right-0 flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 has-[[data-open]]:opacity-100">
        <button aria-label="Remove from watch history" onClick={onRemove} className="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press">
          <Icon name="close" />
        </button>
        <VideoMenu videoId={video.id} channelId={video.channel.id} kids={video.kids} />
      </div>
    </div>
  );
}

function ShortsRow({ items }: { items: HistoryItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const measure = () => {
    const el = ref.current;
    if (el) setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  };
  useEffect(measure, [items.length]);
  const page = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <Icon name="shorts" className="text-[#ff0033]" />
        <h3 className="text-xl leading-7 font-bold">Shorts</h3>
      </div>
      <div className="relative">
        <div ref={ref} onScroll={measure} className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {items.map((v) => (
            <div key={v.id} className="w-[170px] shrink-0">
              <ShortsCard video={v} signedIn />
            </div>
          ))}
        </div>
        {!edges.start && (
          <button aria-label="Previous" onClick={() => page(-1)} className="absolute top-[130px] -left-5 grid size-10 place-items-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)] hover:bg-chip">
            <Icon name="chevronLeft" />
          </button>
        )}
        {!edges.end && (
          <button aria-label="Next" onClick={() => page(1)} className="absolute top-[130px] -right-5 grid size-10 place-items-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)] hover:bg-chip">
            <Icon name="chevronRight" />
          </button>
        )}
      </div>
    </section>
  );
}

export default function HistoryList({ query, type, initial, next: first }: { query: string; type: string; initial: HistoryItem[]; next: number | null }) {
  const [items, setItems] = useState(initial);
  const [next, setNext] = useState(first);
  const sentinel = useRef<HTMLDivElement>(null);
  const loading = useRef(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || next == null) return;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || loading.current) return;
        loading.current = true;
        const page = await loadHistory(query, type, next);
        setItems((list) => [...list, ...page.items.filter((v) => !list.some((x) => x.id === v.id))]);
        setNext(page.next);
        loading.current = false;
      },
      { rootMargin: "800px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [next, query, type]);

  const remove = async (id: string) => {
    setItems((list) => list.filter((v) => v.id !== id));
    await removeHistoryItem(id);
    toast("Removed from watch history");
  };

  if (!items.length) return <p className="pt-2 text-sm">{query ? "No results found" : "This list has no videos."}</p>;

  return (
    <div className="pb-10">
      {groups(items).map((g) => (
        <section key={g.day} className="pb-4">
          <h2 className="pt-2 pb-6 text-xl leading-7 font-bold">{g.day}</h2>
          <div className="flex flex-col gap-4">
            {g.blocks.map((b) => (Array.isArray(b) ? <ShortsRow key={`shorts-${b[0].id}`} items={b} /> : <Row key={b.id} video={b} onRemove={() => remove(b.id)} />))}
          </div>
        </section>
      ))}
      {next != null && <div ref={sentinel} className="h-px" />}
    </div>
  );
}
