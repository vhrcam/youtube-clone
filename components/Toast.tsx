"use client";

import { useEffect, useState } from "react";

type Action = { label: string; onClick: () => void };
type Item = { id: number; text: string; action?: Action };

let next = 0;

export function toast(text: string, opts: { action?: Action } = {}) {
  window.dispatchEvent(new CustomEvent<Item>("yt:toast", { detail: { id: ++next, text, action: opts.action } }));
}

export function Toaster() {
  const [item, setItem] = useState<Item | null>(null);

  useEffect(() => {
    const show = (e: Event) => setItem((e as CustomEvent<Item>).detail);
    window.addEventListener("yt:toast", show);
    return () => window.removeEventListener("yt:toast", show);
  }, []);

  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => setItem(null), 4000);
    return () => clearTimeout(timer);
  }, [item]);

  if (!item) return null;
  return (
    <div
      role="status"
      className="fixed bottom-3 left-3 z-[2200] flex min-h-12 max-w-[min(568px,calc(100vw-24px))] items-center gap-6 rounded-lg bg-cta px-4 py-2.5 text-cta-text shadow-lg"
    >
      <span className="py-1">{item.text}</span>
      {item.action && (
        <button
          className="-my-1 ml-auto shrink-0 rounded-full px-3 py-2 font-medium text-cta-blue hover:bg-white/10"
          onClick={() => {
            item.action?.onClick();
            setItem(null);
          }}
        >
          {item.action.label}
        </button>
      )}
    </div>
  );
}
