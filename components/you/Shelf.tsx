"use client";

import Link from "next/link";
import { Children, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

const arrow = "absolute top-[47px] z-10 grid size-10 place-items-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)] hover:bg-chip";

export default function Shelf({ title, count, href, children }: { title: string; count?: number; href: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const measure = () => {
    const el = ref.current;
    if (el) setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  };
  useEffect(() => {
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);
  const page = (dir: number) => ref.current?.scrollBy({ left: dir * (ref.current.clientWidth - 80), behavior: "smooth" });

  return (
    <section className="pt-6">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="text-xl leading-7 font-bold">
          <Link href={href}>{title}</Link>
          {count != null && <span className="ml-2 text-sm font-normal text-muted">{count.toLocaleString("en-US")}</span>}
        </h2>
        <Link href={href} className="ml-auto flex h-9 items-center rounded-full border border-divider px-4 text-sm font-medium hover:bg-hover">
          View all
        </Link>
      </div>
      <div className="relative">
        <div ref={ref} onScroll={measure} className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
          {Children.map(children, (child) => (
            <div className="w-[206px] shrink-0">{child}</div>
          ))}
        </div>
        {!edges.start && (
          <button aria-label="Previous" onClick={() => page(-1)} className={`${arrow} -left-5`}>
            <Icon name="chevronLeft" />
          </button>
        )}
        {!edges.end && (
          <button aria-label="Next" onClick={() => page(1)} className={`${arrow} -right-5`}>
            <Icon name="chevronRight" />
          </button>
        )}
      </div>
    </section>
  );
}
