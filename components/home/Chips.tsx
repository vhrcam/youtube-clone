"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

export default function Chips({ chips, active, param = "chip" }: { chips: string[]; active: string; param?: string }) {
  const router = useRouter();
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

  useEffect(() => {
    const el = row.current;
    const chip = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && chip) el.scrollLeft = chip.offsetLeft - (el.clientWidth - chip.clientWidth) / 2;
  }, [active]);

  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });
  const pick = (chip: string) => {
    const url = new URL(location.href);
    if (chip === chips[0]) url.searchParams.delete(param);
    else url.searchParams.set(param, chip);
    router.replace(url.pathname + url.search, { scroll: false });
  };

  return (
    <div className="relative">
      {edges.left && (
        <div className="absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-bg from-60% to-transparent pr-6">
          <button aria-label="Previous" onClick={() => scroll(-1)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="chevronLeft" />
          </button>
        </div>
      )}
      <div ref={row} className="no-scrollbar flex scroll-px-16 gap-2 overflow-x-auto">
        {chips.map((chip) => (
          <button
            key={chip}
            aria-pressed={chip === active}
            onClick={() => pick(chip)}
            className={`h-8 shrink-0 rounded-lg px-3 text-sm leading-8 font-medium whitespace-nowrap ${
              chip === active ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"
            }`}
          >
            {chip}
          </button>
        ))}
      </div>
      {edges.right && (
        <div className="absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-bg from-60% to-transparent pl-6">
          <button aria-label="Next" onClick={() => scroll(1)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="chevronRight" />
          </button>
        </div>
      )}
    </div>
  );
}
