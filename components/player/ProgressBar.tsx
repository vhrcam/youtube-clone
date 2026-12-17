"use client";

import { type CSSProperties, type Ref, useState } from "react";
import type { Chapter } from "@/lib/chapters";
import { formatDuration } from "@/lib/format";
import type { Range, Storyboard } from "./store";

type Props = {
  ref: Ref<HTMLDivElement>;
  time: number;
  duration: number;
  chapters: Chapter[];
  storyboard: Storyboard | null;
  range?: Range | null;
  frameWidth: number;
  onScrub: (time: number | null) => void;
  onSeek: (time: number) => void;
};

const fill = (start: number, length: number, v: string) => `calc(clamp(0, (var(${v}) - ${start}) / ${length}, 1) * 100%)`;

export default function ProgressBar({ ref, time, duration, chapters, storyboard, range, frameWidth, onScrub, onSeek }: Props) {
  const [hover, setHover] = useState<{ x: number; width: number; time: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const d = duration || 1;
  const segments = chapters.length
    ? chapters.map((c, i) => ({ start: c.start, end: chapters[i + 1]?.start ?? d, title: c.title }))
    : [{ start: 0, end: d, title: "" }];

  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(r.width, Math.max(0, e.clientX - r.left));
    return { x, width: r.width, time: (x / r.width) * d };
  };

  const current = hover && segments.findLast((s) => s.start <= hover.time);
  const frame = hover && storyboard ? sprite(storyboard, hover.time, frameWidth) : null;
  const tipWidth = frame ? frameWidth : 0;
  const left = hover ? Math.min(Math.max(hover.x, tipWidth / 2), hover.width - tipWidth / 2) : 0;

  return (
    <div
      ref={ref}
      role="slider"
      aria-label="Seek slider"
      aria-valuemin={0}
      aria-valuemax={Math.round(d)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatDuration(time)} of ${formatDuration(d)}`}
      className="group/bar relative h-1.5 cursor-pointer touch-none"
      style={{ "--d": d } as CSSProperties}
      onPointerMove={(e) => {
        const h = at(e);
        setHover(h);
        if (dragging) onScrub(h.time);
      }}
      onPointerLeave={() => !dragging && setHover(null)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const h = at(e);
        setDragging(true);
        setHover(h);
        onScrub(h.time);
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        setDragging(false);
        onSeek(at(e).time);
        onScrub(null);
        if (!e.currentTarget.matches(":hover")) setHover(null);
      }}
    >
      <div className="absolute inset-x-0 -top-[5px] h-4" />
      {segments.map((s, i) => {
        const last = i === segments.length - 1;
        const hovered = hover && current === s;
        return (
          <div
            key={s.start}
            className={`absolute top-px h-1 bg-[rgba(40,40,40,0.6)] transition-transform duration-100 ${i === 0 ? "rounded-l-[3px]" : ""} ${last ? "rounded-r-[3px]" : ""} ${hovered ? "scale-y-[2.25]" : ""}`}
            style={{
              left: `${(s.start / d) * 100}%`,
              width: `calc(${((s.end - s.start) / d) * 100}% - ${last || chapters.length === 0 ? 0 : 4}px)`,
            }}
          >
            <div className="absolute inset-y-0 left-0 bg-white/40" style={{ width: fill(s.start, s.end - s.start, "--b") }} />
            {hover && (
              <div className="absolute inset-y-0 left-0 bg-white/50" style={{ width: `${Math.min(1, Math.max(0, (hover.time - s.start) / (s.end - s.start))) * 100}%` }} />
            )}
            <div
              className="absolute inset-y-0 left-0 bg-[linear-gradient(90deg,#ff0033_80%,#ff2791)]"
              style={{ width: fill(s.start, s.end - s.start, "--t") }}
            />
          </div>
        );
      })}
      {range && (
        <>
          <div className="pointer-events-none absolute top-0 left-0 h-1.5 rounded-l-[3px] bg-black/70" style={{ width: `${(range.start / d) * 100}%` }} />
          <div className="pointer-events-none absolute top-0 right-0 h-1.5 rounded-r-[3px] bg-black/70" style={{ width: `${Math.max(0, 1 - range.end / d) * 100}%` }} />
        </>
      )}
      <div
        className={`absolute top-[-3px] size-3 -translate-x-1/2 rounded-full bg-[#ff0033] transition-transform duration-100 ${hover ? "scale-[1.1]" : ""}`}
        style={{ left: "calc(clamp(0, var(--t) / var(--d), 1) * 100%)" }}
      />
      {hover && (
        <div
          className="pointer-events-none absolute bottom-[49px] flex -translate-x-1/2 flex-col items-center gap-2.5"
          style={{ left }}
        >
          {frame && (
            <div
              className="rounded-lg border border-white bg-black bg-no-repeat"
              style={{ width: frameWidth + 2, height: frame.height + 2, ...frame.style }}
            />
          )}
          <div className="flex h-[31px] max-w-[320px] items-center gap-2 rounded-2xl bg-black/60 px-4 text-[13px] leading-[15px] font-medium whitespace-nowrap">
            <span>{formatDuration(hover.time)}</span>
            {current?.title && <span className="truncate">{current.title}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export function sprite(sb: Storyboard, time: number, width: number) {
  const index = Math.min(sb.count - 1, Math.floor(time / sb.interval));
  const perSheet = sb.cols * sb.rows;
  const sheet = Math.floor(index / perSheet);
  const k = index % perSheet;
  const scale = width / sb.width;
  return {
    height: Math.round(sb.height * scale),
    style: {
      backgroundImage: `url(${sb.url.replace("{n}", String(sheet))})`,
      backgroundSize: `${sb.cols * sb.width * scale}px ${sb.rows * sb.height * scale}px`,
      backgroundPosition: `${-(k % sb.cols) * sb.width * scale}px ${-Math.floor(k / sb.cols) * sb.height * scale}px`,
      backgroundOrigin: "content-box",
    } satisfies CSSProperties,
  };
}
