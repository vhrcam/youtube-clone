"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { Confirm } from "@/components/watch/Modal";
import Player from "./Player";
import { playQueued, removeQueued } from "./queue";
import QueueList from "./QueueList";
import { closeMini, EMPTY, playerStore, setClosing, setComments } from "./store";

const keepOpen = () => setClosing(false);

type Movable = HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void };

export default function PlayerHost() {
  const router = useRouter();
  const { video, slot, mini, queue, closing } = useSyncExternalStore(playerStore.subscribe, playerStore.get, () => EMPTY);
  const [listOpen, setListOpen] = useState(false);
  const [box] = useState(() => {
    if (typeof document === "undefined") return null;
    const el = document.createElement("div");
    el.className = "absolute inset-0";
    return el;
  });
  const [park, setPark] = useState<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const docked = Boolean(mini && !slot && video);
  const target: Movable | null = slot ?? (docked ? frame : park);

  useLayoutEffect(() => {
    if (!box || !target || box.parentElement === target) return;
    if (box.isConnected && target.moveBefore) target.moveBefore(box, null);
    else target.appendChild(box);
  }, [box, target]);

  useEffect(() => {
    if (!slot && document.fullscreenElement === document.documentElement && !/^\/(watch|clip)\b/.test(location.pathname)) void document.exitFullscreen();
  }, [slot]);

  useEffect(() => {
    const onChange = () => !document.fullscreenElement && setComments(false);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  return (
    <>
      <div ref={setPark} hidden />
      {box && video && createPortal(<Player key={`${video.id} ${video.hls}`} video={video} mini={!slot} />, box)}
      {docked && video && (
        <div id="miniplayer" className="fixed right-4 bottom-4 z-[2000] w-[min(400px,calc(100vw-32px))] overflow-hidden rounded-xl bg-bg shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:bg-[#212121]">
          <div ref={setFrame} className="relative aspect-video bg-black" />
          <div className="flex items-center pr-2">
            <Link href={`/watch?v=${video.id}`} className="block min-w-0 flex-1 px-4 pt-3 pb-[22px]">
              <h1 translate="no" className="truncate text-sm leading-5 font-medium">{video.title}</h1>
              <p className="mt-1 truncate text-xs leading-[18px] text-muted">
                {queue.length ? (
                  <>
                    Queue<span className="mx-1">•</span>
                    {queue.findIndex((q) => q.id === video.id) + 1} / {queue.length}
                  </>
                ) : (
                  video.channel.name
                )}
              </p>
            </Link>
            {queue.length > 0 && (
              <button aria-label={listOpen ? "Collapse" : "Expand"} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setListOpen(!listOpen)}>
                <Icon name={listOpen ? "chevronDown" : "chevronUp"} />
              </button>
            )}
          </div>
          {listOpen && queue.length > 0 && (
            <div className="max-h-[290px] overflow-y-auto border-t border-divider">
              <QueueList items={queue} current={video.id} onPlay={(id) => void playQueued(id, router.push)} onRemove={removeQueued} />
            </div>
          )}
        </div>
      )}
      {docked && closing && (
        <Confirm title="Queue will be cleared" action="Close player" onConfirm={closeMini} onClose={keepOpen}>
          <p>Are you sure you want to close the player?</p>
        </Confirm>
      )}
    </>
  );
}
