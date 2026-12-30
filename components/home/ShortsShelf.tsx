"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

export default function ShortsShelf({ items }: { items: React.ReactNode[] }) {
  const [more, setMore] = useState(false);
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <section className="border-t border-divider pt-6">
      <div className="mb-4 flex items-center">
        <Icon name="shorts" size={24} className="mr-2 text-[#ff0033]" />
        <h2 className="flex-1 text-xl leading-7 font-bold">Shorts</h2>
        <button aria-label="Not interested" onClick={() => setClosed(true)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      <div className={`grid grid-cols-[repeat(auto-fill,minmax(min(190px,calc(50%-8px)),1fr))] gap-x-4 ${more ? "gap-y-6" : "auto-rows-[0] grid-rows-[auto] overflow-hidden"}`}>
        {items}
      </div>
      {items.length > 4 && (
        <div className="relative mt-6 flex justify-center">
          <div className="absolute inset-x-0 top-1/2 h-px bg-divider" />
          <button
            onClick={() => setMore(!more)}
            className="relative flex h-9 w-[min(343px,100%)] items-center justify-center gap-1.5 rounded-full border border-divider bg-bg text-sm font-medium hover:bg-chip"
          >
            {more ? "Show less" : "Show more"}
            <Icon name={more ? "chevronUp" : "chevronDown"} />
          </button>
        </div>
      )}
    </section>
  );
}
