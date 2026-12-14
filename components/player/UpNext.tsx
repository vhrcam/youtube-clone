"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { formatDuration, formatViews } from "@/lib/format";
import { PlayIcon } from "./icons";
import type { NextVideo } from "./store";

const SECONDS = 8;

export default function UpNext({ next, onCancel, onPlay }: { next: NextVideo; onCancel: () => void; onPlay: () => void }) {
  const [left, setLeft] = useState(SECONDS);
  const go = useEffectEvent(onPlay);

  useEffect(() => {
    if (left <= 0) {
      go();
      return;
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80 p-6 text-white" onClick={(e) => e.stopPropagation()}>
      <div className="flex w-[min(100%,420px)] flex-col items-center text-center">
        <p className="text-sm leading-5 text-white/70">
          Up next in <span className="font-medium text-white">{left}</span>
        </p>
        <button aria-label={`Play ${next.title}`} className="relative mt-3 block aspect-video w-[min(100%,320px)] overflow-hidden rounded-xl" onClick={onPlay}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={next.thumbnail} alt="" className="size-full object-cover" />
          <span className="absolute inset-0 grid place-items-center bg-black/30">
            <span className="relative grid size-16 place-items-center">
              <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="32" cy="32" r="29" fill="rgba(0,0,0,.5)" stroke="rgba(255,255,255,.3)" strokeWidth="4" />
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="white"
                  strokeWidth="4"
                  pathLength={100}
                  strokeDasharray="100"
                  style={{ animation: `upnext ${SECONDS}s linear forwards` }}
                />
              </svg>
              <PlayIcon className="relative size-8" />
            </span>
          </span>
          <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1 text-xs leading-[18px] font-medium">{formatDuration(next.duration)}</span>
        </button>
        <p className="mt-3 line-clamp-2 text-base leading-[22px] font-medium">{next.title}</p>
        <p className="mt-1 text-sm leading-5 text-white/70">
          {next.channel} • {formatViews(next.views)}
        </p>
        <div className="mt-4 flex gap-3">
          <button className="h-9 rounded-full bg-white/10 px-4 text-sm font-medium hover:bg-white/20" onClick={onCancel}>
            Cancel
          </button>
          <button className="h-9 rounded-full bg-white px-4 text-sm font-medium text-[#0f0f0f] hover:bg-white/90" onClick={onPlay}>
            Play now
          </button>
        </div>
      </div>
      <style href="yt-upnext" precedence="default">{`@keyframes upnext{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}`}</style>
    </div>
  );
}
