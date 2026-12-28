"use client";

import { useCallback, useState } from "react";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { MoreVertIcon } from "@/components/watch/icons";
import { formatDuration } from "@/lib/format";
import { PlayIcon } from "./icons";
import type { QueueItem } from "./store";

function Row({ item, index, current, onPlay, onRemove }: { item: QueueItem; index: number; current: boolean; onPlay: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div className={`group relative flex cursor-pointer items-center py-1 pr-2 ${current ? "bg-chip" : "hover:bg-hover"}`} onClick={onPlay}>
      <div className="grid w-6 shrink-0 place-items-center text-xs text-muted">{current ? <PlayIcon className="size-3" /> : index + 1}</div>
      <div className="relative aspect-video w-[100px] shrink-0 overflow-hidden rounded-lg bg-chip">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.thumbnail} alt="" className="size-full object-cover" />
        <span
          className={`absolute right-1 bottom-1 rounded px-1 text-xs leading-[18px] font-medium text-white ${item.live ? "bg-[rgba(225,0,45,0.9)]" : "bg-black/60"}`}
        >
          {item.live ? "LIVE" : formatDuration(item.duration)}
        </span>
      </div>
      <div className="ml-2 min-w-0 flex-1">
        <div translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{item.title}</div>
        <div className="truncate text-xs leading-[18px] text-muted">{item.channel}</div>
      </div>
      <div ref={ref} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Action menu" className={`grid size-10 place-items-center rounded-full hover:bg-chip-hover ${open ? "" : "opacity-0 group-hover:opacity-100"}`} onClick={() => setOpen(!open)}>
          <MoreVertIcon className="size-6" />
        </button>
        {open && (
          <MenuPanel className="top-10 right-0 w-max">
            <button
              className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover"
              onClick={() => {
                close();
                onRemove();
              }}
            >
              Remove from queue
            </button>
          </MenuPanel>
        )}
      </div>
    </div>
  );
}

export default function QueueList({ items, current, onPlay, onRemove }: { items: QueueItem[]; current: string | null; onPlay: (id: string) => void; onRemove: (id: string) => void }) {
  return (
    <div className="py-1">
      {items.map((item, i) => (
        <Row key={item.id} item={item} index={i} current={item.id === current} onPlay={() => onPlay(item.id)} onRemove={() => onRemove(item.id)} />
      ))}
    </div>
  );
}
