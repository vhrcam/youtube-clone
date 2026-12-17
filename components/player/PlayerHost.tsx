"use client";

import Link from "next/link";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Player from "./Player";
import { playerStore } from "./store";

const empty = { video: null, slot: null, mini: false, theater: false, range: null };

type Movable = HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void };

export default function PlayerHost() {
  const { video, slot, mini } = useSyncExternalStore(playerStore.subscribe, playerStore.get, () => empty);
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

  return (
    <>
      <div ref={setPark} hidden />
      {box && video && createPortal(<Player key={`${video.id}${video.live ? ":live" : ""}`} video={video} mini={!slot} />, box)}
      {docked && video && (
        <div className="fixed right-4 bottom-4 z-[2000] w-[400px] overflow-hidden rounded-xl bg-bg shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:bg-[#212121]">
          <div ref={setFrame} className="relative aspect-video bg-black" />
          <Link href={`/watch?v=${video.id}`} className="block px-4 pt-3 pb-[22px]">
            <h1 className="truncate text-sm leading-5 font-medium">{video.title}</h1>
            <p className="mt-1 truncate text-xs leading-[18px] text-muted">{video.channel.name}</p>
          </Link>
        </div>
      )}
    </>
  );
}
