"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

export default function Shelf({
  title,
  items,
  itemClass = "w-[251px]",
  playAll,
  icon,
  href,
}: {
  title: string;
  items: React.ReactNode[];
  itemClass?: string;
  playAll?: string;
  icon?: React.ReactNode;
  href?: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = () => setEdges({ left: el.scrollLeft > 0, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, []);

  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.9, behavior: "smooth" });
  const arrow = "absolute top-[30%] z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)] hover:bg-chip-hover";

  return (
    <section className="border-b border-divider py-6 last:border-0">
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h2 className="text-xl leading-7 font-bold">{title}</h2>
        {playAll && (
          <Link href={playAll} className="ml-2 flex h-9 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-medium hover:bg-hover">
            <Icon name="playSmall" size={20} />
            Play all
          </Link>
        )}
        {href && (
          <Link href={href} className="ml-auto flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
            View all
          </Link>
        )}
      </div>
      <div className="relative">
        {edges.left && (
          <button aria-label="Previous" onClick={() => scroll(-1)} className={`${arrow} -left-5`}>
            <Icon name="chevronLeft" />
          </button>
        )}
        <div ref={row} className="no-scrollbar flex gap-x-1 overflow-x-auto">
          {items.map((item, i) => (
            <div key={i} className={`shrink-0 pr-3 ${itemClass}`}>
              {item}
            </div>
          ))}
        </div>
        {edges.right && (
          <button aria-label="Next" onClick={() => scroll(1)} className={`${arrow} -right-5`}>
            <Icon name="chevronRight" />
          </button>
        )}
      </div>
    </section>
  );
}
