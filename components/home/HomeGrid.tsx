"use client";

import { useEffect, useRef, useState } from "react";

export default function HomeGrid({ items, shelf, shelfAfterRows = 2 }: { items: React.ReactNode[]; shelf?: React.ReactNode; shelfAfterRows?: number }) {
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
  return (
    <div ref={ref} className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10">
      {items.slice(0, at)}
      {shelf && <div className="col-span-full">{shelf}</div>}
      {items.slice(at)}
    </div>
  );
}
