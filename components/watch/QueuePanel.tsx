"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { playQueued, removeQueued } from "@/components/player/queue";
import QueueList from "@/components/player/QueueList";
import { playerStore, setQueue } from "@/components/player/store";

const none = { video: null, slot: null, mini: false, theater: false, ambient: true, range: null, queue: [], comments: false, chatHidden: false };

export default function QueuePanel() {
  const router = useRouter();
  const { video, queue } = useSyncExternalStore(playerStore.subscribe, playerStore.get, () => none);
  const [collapsed, setCollapsed] = useState(false);
  if (!queue.length) return null;
  const index = queue.findIndex((q) => q.id === video?.id);
  const next = queue[index + 1];

  return (
    <section className="mb-4 overflow-hidden rounded-xl border border-black/20 dark:border-white/20">
      <div className="flex items-start pt-3 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-7 font-bold">Queue</h2>
          <p className="mt-1.5 truncate text-xs leading-[18px] text-muted">
            {collapsed && next ? (
              <>
                <span className="font-medium text-text">Next:</span> {next.title}
              </>
            ) : (
              `${index + 1} / ${queue.length}`
            )}
          </p>
        </div>
        <button aria-label={collapsed ? "Expand" : "Collapse"} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setCollapsed(!collapsed)}>
          <Icon name={collapsed ? "chevronDown" : "chevronUp"} />
        </button>
      </div>
      {collapsed ? (
        <div className="h-3" />
      ) : (
        <>
          <div className="flex justify-end pr-2">
            <button aria-label="Clear queue" className="h-10 rounded-full px-4 text-sm font-medium hover:bg-chip-hover" onClick={() => setQueue([])}>
              Clear
            </button>
          </div>
          <div className="max-h-[400px] overflow-y-auto pb-2">
            <QueueList items={queue} current={video?.id ?? null} onPlay={(id) => void playQueued(id, router.push)} onRemove={removeQueued} />
          </div>
        </>
      )}
    </section>
  );
}
