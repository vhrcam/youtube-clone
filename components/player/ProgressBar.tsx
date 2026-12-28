"use client";

import { type CSSProperties, type Ref, useId, useLayoutEffect, useRef, useState } from "react";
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
  heat?: { values: number[]; peak: number | null } | null;
  marks?: number[];
  live?: boolean;
  disabled?: boolean;
  frameWidth: number;
  onScrub: (time: number | null) => void;
  onSeek: (time: number) => void;
};

const behind = (time: number) => `${time < 0 ? "-" : ""}${formatDuration(Math.abs(Math.floor(time)))}`;

const fill = (start: number, length: number, v: string) => `calc(clamp(0, (var(${v}) - ${start}) / ${length}, 1) * 100%)`;

function heatPath(values: number[]) {
  const y = (v: number) => (100 - v * 100).toFixed(1);
  let d = `M 0,100 L 0,${y(values[0])}`;
  let px = 0;
  let py = values[0];
  values.forEach((v, i) => {
    const x = i * 10 + 5;
    const mx = (px + x) / 2;
    d += ` C ${mx},${y(py)} ${mx},${y(v)} ${x},${y(v)}`;
    px = x;
    py = v;
  });
  return `${d} L 1000,${y(py)} L 1000,100 Z`;
}

export default function ProgressBar({ ref, time, duration, chapters, storyboard, range, heat, marks, live, disabled, frameWidth, onScrub, onSeek }: Props) {
  const [pointer, setPointer] = useState<{ x: number; width: number } | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const clip = useId();
  const [dragging, setDragging] = useState(false);
  const d = duration || 1;
  const segments = chapters.length
    ? chapters.map((c, i) => ({ start: c.start, end: chapters[i + 1]?.start ?? d, title: c.title }))
    : [{ start: 0, end: d, title: "" }];

  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.min(r.width, Math.max(0, e.clientX - r.left)), width: r.width };
  };
  const timeAt = ({ x, width }: { x: number; width: number }) => (x / width) * d;

  useLayoutEffect(() => {
    if (!pointer) return;
    const half = tip.current!.offsetWidth / 2;
    tip.current!.style.left = `${Math.min(Math.max(pointer.x, half), pointer.width - half)}px`;
  });

  const hover = pointer && { time: timeAt(pointer) };
  const current = hover && segments.findLast((s) => s.start <= hover.time);
  const frame = hover && storyboard ? sprite(storyboard, hover.time, frameWidth) : null;
  const path = heat ? heatPath(heat.values) : "";
  const replayed = Boolean(hover && heat?.peak != null && Math.abs((hover.time / d) * 100 - (heat.peak + 0.5)) <= 2);
  const gap = (i: number) => (i === segments.length - 1 || chapters.length === 0 ? 0 : 4);

  return (
    <div
      ref={ref}
      role="slider"
      aria-label="Seek slider"
      aria-disabled={disabled}
      aria-valuemin={0}
      aria-valuemax={Math.round(d)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatDuration(time)} of ${formatDuration(d)}`}
      className={`group/bar relative h-1.5 cursor-pointer touch-none ${disabled ? "pointer-events-none" : ""}`}
      style={{ "--d": d } as CSSProperties}
      onPointerMove={(e) => {
        const p = at(e);
        setPointer(p);
        if (dragging) onScrub(timeAt(p));
      }}
      onPointerLeave={() => !dragging && setPointer(null)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = at(e);
        setDragging(true);
        setPointer(p);
        onScrub(timeAt(p));
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        setDragging(false);
        onSeek(timeAt(at(e)));
        onScrub(null);
        if (!e.currentTarget.matches(":hover")) setPointer(null);
      }}
    >
      <div className="absolute inset-x-0 -top-[5px] h-4" />
      {heat && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[7px] h-10 opacity-0 transition-opacity duration-200 group-hover/bar:opacity-100">
          {segments.map((s, i) => {
            const x0 = (s.start / d) * 1000;
            return (
              <svg
                key={s.start}
                viewBox={`${x0} 0 ${(s.end / d) * 1000 - x0} 100`}
                preserveAspectRatio="none"
                className="absolute bottom-0 h-full"
                style={{ left: `${(s.start / d) * 100}%`, width: `calc(${((s.end - s.start) / d) * 100}% - ${gap(i)}px)` }}
              >
                <clipPath id={`${clip}${i}`}>
                  <rect x={0} y={0} width={hover ? (hover.time / d) * 1000 : 0} height={100} />
                </clipPath>
                <path d={path} fill="white" fillOpacity={0.3} />
                <path d={path} fill="white" fillOpacity={0.35} clipPath={`url(#${clip}${i})`} />
              </svg>
            );
          })}
        </div>
      )}
      {segments.map((s, i) => {
        const last = i === segments.length - 1;
        const hovered = hover && current === s;
        return (
          <div
            key={s.start}
            className={`absolute top-px h-1 bg-[rgba(40,40,40,0.6)] transition-transform duration-100 ${i === 0 ? "rounded-l-[3px]" : ""} ${last ? "rounded-r-[3px]" : ""} ${hovered ? "scale-y-[2.25]" : ""}`}
            style={{
              left: `${(s.start / d) * 100}%`,
              width: `calc(${((s.end - s.start) / d) * 100}% - ${gap(i)}px)`,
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
      {marks?.map((at) => <div key={at} className="pointer-events-none absolute top-px h-1 w-1.5 bg-[#ffcc00]" style={{ left: `${(at / d) * 100}%` }} />)}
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
          ref={tip}
          className="pointer-events-none absolute bottom-[49px] flex w-max -translate-x-1/2 flex-col items-center gap-2.5"
        >
          {replayed && <span className="text-[13px] leading-[15px] font-medium [text-shadow:0_0_2px_rgba(0,0,0,0.5)]">Most replayed</span>}
          {frame && (
            <div
              className="rounded-lg border border-white bg-black bg-no-repeat"
              style={{ width: frameWidth + 2, height: frame.height + 2, ...frame.style }}
            />
          )}
          <div className="flex h-[31px] max-w-[320px] items-center gap-2 rounded-2xl bg-black/60 px-4 text-[13px] leading-[15px] font-medium whitespace-nowrap">
            <span>{live ? behind(hover.time - d) : formatDuration(hover.time)}</span>
            {current?.title && <span translate="no" className="truncate">{current.title}</span>}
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
