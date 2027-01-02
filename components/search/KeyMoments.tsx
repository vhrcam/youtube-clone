"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { formatDuration } from "@/lib/format";

export type Moment = { start: number; title: string; frame: { url: string; x: number; y: number; cols: number; rows: number } | null };

function Frame({ frame, className }: { frame: Moment["frame"]; className: string }) {
  if (!frame) return <div className={`bg-skeleton ${className}`} />;
  return (
    <div
      className={`bg-skeleton ${className}`}
      style={{
        backgroundImage: `url(${frame.url})`,
        backgroundSize: `${frame.cols * 100}% ${frame.rows * 100}%`,
        backgroundPosition: `${frame.cols > 1 ? (frame.x / (frame.cols - 1)) * 100 : 0}% ${frame.rows > 1 ? (frame.y / (frame.rows - 1)) * 100 : 0}%`,
      }}
    />
  );
}

export default function KeyMoments({ videoId, moments }: { videoId: string; moments: Moment[] }) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-3 flex w-full items-center gap-3 rounded-lg bg-chip p-1.5 text-left text-xs hover:bg-chip-hover">
        <Frame frame={moments[0].frame} className="aspect-video w-[52px] shrink-0 rounded" />
        <span className="min-w-0 flex-1 truncate">
          <span className="mr-1.5 font-medium">{`${moments.length} chapters`}</span>
          <span className="text-muted">{moments.map((m) => m.title).join(" | ")}</span>
        </span>
        <Icon name="chevronDown" className="shrink-0" />
      </button>
    );
  return (
    <div className="mt-3 rounded-lg bg-chip">
      <button onClick={() => setOpen(false)} className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium">
        {`${moments.length} chapters in this video`}
        <Icon name="chevronUp" />
      </button>
      <div className="relative">
        <div ref={row} className="no-scrollbar flex gap-4 overflow-x-auto px-2 pb-3">
          {moments.map((m) => (
            <Link key={m.start} href={`/watch?v=${videoId}&t=${Math.floor(m.start)}s`} className="w-[156px] shrink-0">
              <Frame frame={m.frame} className="aspect-video w-full rounded-lg" />
              <div className="relative my-2 flex h-[18px] items-center">
                <span className="absolute inset-x-0 top-1/2 h-px bg-muted/40" />
                <span className="relative rounded bg-chip-hover px-1 text-xs leading-[18px] tabular-nums">{formatDuration(m.start)}</span>
              </div>
              <p translate="no" className="line-clamp-2 text-sm leading-5">{m.title}</p>
            </Link>
          ))}
        </div>
        {moments.length > 3 && (
          <button
            onClick={() => row.current?.scrollBy({ left: 344, behavior: "smooth" })}
            aria-label="Next"
            className="absolute top-[30%] right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)] hover:bg-chip-hover"
          >
            <Icon name="chevronRight" />
          </button>
        )}
      </div>
    </div>
  );
}
