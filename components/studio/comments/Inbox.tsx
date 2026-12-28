"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { useCan } from "../Access";

type Page<T> = { items: T[]; next: string | null };

export function usePaged<T extends { id: string }>(first: Page<T>, fetchPage: (cursor: string) => Promise<Page<T>>) {
  const [items, setItems] = useState(first.items);
  const [cursor, setCursor] = useState(first.next);
  const [gone, setGone] = useState<string[]>([]);
  const shift = (n: number) => setCursor((c) => c && String(Math.max(0, Number(c) + n)));
  return {
    items: items.filter((i) => !gone.includes(i.id)),
    cursor,
    load: async (at: string) => {
      const page = await fetchPage(at);
      setItems((old) => [...old, ...page.items.filter((i) => !old.some((o) => o.id === i.id))]);
      setCursor(page.next);
    },
    hide: (ids: string[]) => {
      setGone((g) => [...g, ...ids]);
      shift(-ids.length);
    },
    undo: (ids: string[]) => {
      setGone((g) => g.filter((id) => !ids.includes(id)));
      shift(ids.length);
    },
  };
}

export function BulkButton({ icon, children, onClick }: { icon: IconName; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-8 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-medium whitespace-nowrap hover:bg-hover">
      <Icon name={icon} size={20} />
      {children}
    </button>
  );
}

const grid = "-mx-8 grid gap-y-0 border-b border-studio-border pr-8 pl-[27px] max-sm:grid-cols-[32px_48px_minmax(0,1fr)] sm:grid-cols-[53px_56px_minmax(0,1fr)] lg:grid-cols-[53px_56px_minmax(0,1fr)_300px]";

export default function Inbox<T extends { id: string }>({
  items,
  heading,
  bulk,
  empty,
  cursor,
  load,
  children,
}: {
  items: T[];
  heading: string;
  bulk?: (chosen: T[]) => React.ReactNode;
  empty: string;
  cursor: string | null;
  load: (cursor: string) => void;
  children: (item: T) => React.ReactNode;
}) {
  const canEdit = useCan("edit") && Boolean(bulk);
  const [picked, setPicked] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const more = useEffectEvent(load);
  const chosen = items.filter((i) => picked.includes(i.id));

  useEffect(() => {
    if (!cursor || !end.current) return;
    const watcher = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        watcher.disconnect();
        more(cursor);
      },
      { rootMargin: "600px" },
    );
    watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [cursor]);

  return (
    <>
      <div className={`-mx-8 flex min-h-[42px] items-center border-y border-studio-border pr-8 pl-[27px] text-sm ${chosen.length ? "bg-chip" : ""}`}>
        {canEdit && (
          <input
            type="checkbox"
            aria-label="Select all"
            checked={items.length > 0 && chosen.length === items.length}
            onChange={(e) => setPicked(e.target.checked ? items.map((i) => i.id) : [])}
            className="size-[18px] shrink-0 accent-text"
          />
        )}
        {chosen.length ? (
          <div className="no-scrollbar ml-6 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            <span className="mr-3 shrink-0 font-medium">{`${chosen.length} selected`}</span>
            {bulk?.(chosen)}
            <button type="button" aria-label="Clear selection" title="Clear selection" onClick={() => setPicked([])} className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" />
            </button>
          </div>
        ) : (
          <span className={`font-medium text-muted ${canEdit ? "ml-[62px] sm:ml-[91px]" : "ml-20 sm:ml-[109px]"}`}>{heading}</span>
        )}
      </div>
      {items.map((item) => (
        <div key={item.id} className={`${grid} py-[18px] ${picked.includes(item.id) ? "bg-chip/50" : ""}`}>
          <span>
            {canEdit && (
              <input
                type="checkbox"
                aria-label="Select"
                checked={picked.includes(item.id)}
                onChange={(e) => {
                  const on = e.target.checked;
                  setPicked((all) => (on ? [...all, item.id] : all.filter((id) => id !== item.id)));
                }}
                className="mt-px size-[18px] accent-text"
              />
            )}
          </span>
          {children(item)}
        </div>
      ))}
      {!items.length && !cursor && (
        <div className="flex flex-col items-center py-20 text-center text-sm text-muted">
          <Icon name="comment" size={64} />
          <p className="mt-3">{empty}</p>
        </div>
      )}
      {cursor && <div ref={end} className="h-24" />}
    </>
  );
}
