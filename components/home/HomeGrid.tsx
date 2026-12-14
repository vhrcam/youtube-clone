"use client";

import { useEffect, useRef, useState } from "react";

export default function HomeGrid({ items, shelf, shelfAfterRows = 2, extra }: { items: React.ReactNode[]; shelf?: React.ReactNode; shelfAfterRows?: number; extra?: { afterRows: number; node: React.ReactNode } }) {
  const ref = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setCols(getComputedStyle(el).gridTemplateColumns.split(" ").length));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const at = Math.min(items.length, cols * shelfAfterRows);
  const later = extra ? Math.min(items.length, Math.max(at, cols * extra.afterRows)) : items.length;
  return (
    <div ref={ref} className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10">
      {items.slice(0, at)}
      {shelf && <div className="col-span-full">{shelf}</div>}
      {items.slice(at, later)}
      {extra && <div className="col-span-full">{extra.node}</div>}
      {items.slice(later)}
    </div>
  );
}
