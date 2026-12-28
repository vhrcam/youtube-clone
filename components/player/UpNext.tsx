"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { formatDuration } from "@/lib/format";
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

  const pill = "h-9 flex-1 rounded-full text-sm font-medium uppercase";
  return (
    <div className="@container absolute inset-0 z-10 bg-black text-white" onClick={(e) => e.stopPropagation()}>
      <div className="flex h-full flex-col items-center justify-center pb-[39px]">
        <div className="w-[360px] max-w-[calc(100%-32px)] @max-[640px]:w-[374px]">
          <p className="text-[15px] leading-6 text-white/70 @max-[640px]:text-sm">
            Up next in <span className="text-white">{left}</span>
          </p>
          <div className="mt-2.5 @max-[640px]:grid @max-[640px]:grid-cols-2 @max-[640px]:gap-2">
            <button aria-label={`Play ${next.title}`} className="relative block aspect-video w-full overflow-hidden rounded-xl border border-[#4c4c4c]" onClick={onPlay}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={next.thumbnail} alt="" className="size-full object-cover" />
              <span className="absolute right-1 bottom-1 rounded-xs bg-black/80 px-1 text-xs leading-4 font-medium tracking-[0.5px]">{formatDuration(next.duration)}</span>
            </button>
            <div>
              <p translate="no" className="mt-3 line-clamp-2 text-lg leading-6 @max-[640px]:mt-0 @max-[640px]:text-sm @max-[640px]:leading-[18px] @max-[640px]:font-medium">{next.title}</p>
              <p className="mt-1 truncate text-sm leading-[21px] text-[#aaa]">{next.channel}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button className={`${pill} bg-white/10 hover:bg-white/20`} onClick={onCancel}>
              Cancel
            </button>
            <button className={`${pill} bg-white/30 text-[#eee] hover:bg-white/40`} onClick={onPlay}>
              Play Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
