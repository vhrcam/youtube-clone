"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

const GRIDS = {
  videos: "grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4",
  shorts: "grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-4",
  posts: "grid-cols-[repeat(auto-fill,minmax(330px,1fr))] gap-x-4",
  movies: "grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-4",
  products: "grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-4",
};

export default function RichShelf({
  title,
  items,
  kind = "videos",
  icon,
  href,
  full = false,
}: {
  title: string;
  items: React.ReactNode[];
  kind?: keyof typeof GRIDS;
  icon?: React.ReactNode;
  href?: string;
  full?: boolean;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(4);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setCols(getComputedStyle(el).gridTemplateColumns.split(" ").length));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="mt-6 first:mt-0">
      <div className="mb-4 flex items-center gap-2 px-2">
        {icon}
        <h2 className="flex-1 text-xl leading-7 font-bold">{title}</h2>
        {href && (
          <Link href={href} className="rounded-full px-4 py-2 text-sm font-medium text-blue hover:bg-blue-hover">
            View all
          </Link>
        )}
      </div>
      <div ref={grid} className={`grid ${GRIDS[kind]} ${more || full ? "gap-y-10" : "auto-rows-[0] grid-rows-[auto] overflow-hidden"}`}>
        {items}
      </div>
      {!full && (
        <div className="relative mt-6 flex justify-center">
          <div className="absolute inset-x-0 top-1/2 h-px bg-divider" />
          {items.length > cols && (
            <button
              onClick={() => setMore(!more)}
              className="relative flex h-10 w-[min(360px,100%)] items-center justify-center gap-1.5 rounded-full border border-divider bg-bg text-sm font-medium hover:bg-chip"
            >
              {more ? "Show less" : "Show more"}
              <Icon name={more ? "chevronUp" : "chevronDown"} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
