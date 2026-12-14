"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import PlaylistCard from "@/components/video/PlaylistCard";
import type { PlaylistCard as Card } from "@/lib/playlists";

type Entry = { card: Card; saved: boolean };
type Filter = "owned" | "saved" | null;

const SORTS = [
  ["recent", "Recently added"],
  ["az", "A-Z"],
] as const;

export default function LibraryGrid({ entries }: { entries: Entry[] }) {
  const [sort, setSort] = useState<"recent" | "az">("recent");
  const [filter, setFilter] = useState<Filter>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  const pinned = (c: Card) => (c.kind === "custom" ? 1 : 0);
  const shown = entries
    .filter((e) => (filter === "owned" ? !e.saved : filter === "saved" ? e.saved : true))
    .sort((a, b) => (sort === "az" ? a.card.title.localeCompare(b.card.title) : pinned(a.card) - pinned(b.card) || b.card.updatedAt - a.card.updatedAt));

  const chip = (on: boolean) => `flex h-8 items-center gap-1 rounded-lg px-3 text-sm font-medium ${on ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 pb-6">
        <div ref={ref} className="relative">
          <button onClick={() => setOpen(!open)} className={chip(false)}>
            {SORTS.find(([k]) => k === sort)![1]}
            <Icon name="chevronDown" size={20} />
          </button>
          {open && (
            <MenuPanel className="top-10 left-0 w-max min-w-[180px]">
              {SORTS.map(([key, label]) => (
                <button
                  key={key}
                  role="menuitemradio"
                  aria-checked={key === sort}
                  onClick={() => {
                    setSort(key);
                    setOpen(false);
                  }}
                  className={`flex h-10 w-full items-center px-4 text-left text-sm hover:bg-hover ${key === sort ? "bg-chip" : ""}`}
                >
                  {label}
                </button>
              ))}
            </MenuPanel>
          )}
        </div>
        {(["owned", "saved"] as const).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(filter === f ? null : f)} className={chip(filter === f)}>
            {f === "owned" ? "Owned" : "Saved"}
          </button>
        ))}
      </div>
      {shown.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-x-4 gap-y-8 pb-10">
          {shown.map((e) => (
            <PlaylistCard key={e.card.id} playlist={e.card} showOwner={e.saved} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">{filter === "saved" ? "Playlists you save will show up here." : "No playlists yet."}</p>
      )}
    </>
  );
}
