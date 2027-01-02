"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { sprite } from "@/components/player/ProgressBar";
import type { Range, Storyboard } from "@/components/player/store";

const FRAMES = 6;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const tenth = (v: number) => Math.round(v * 10) / 10;
const windowFor = (sel: Range, span: number, duration: number) => clamp(sel.start - (span - (sel.end - sel.start)) / 2, 0, Math.max(0, duration - span));

type Props = { duration: number; storyboard: Storyboard | null; sel: Range; min?: number; max?: number; onChange?: (range: Range) => void; onSeek?: (time: number) => void };

export default function RangeStrip({ duration, storyboard, sel, min = 5, max = 60, onChange, onSeek }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const span = Math.min(duration, 75);
  const [from, setFrom] = useState(() => windowFor(sel, span, duration));
  const pct = (t: number) => `${((t - from) / span) * 100}%`;

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const drag = (kind: "move" | "start" | "end") => (e: React.PointerEvent<HTMLElement>) => {
    if (!onChange || !width) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const s0 = sel;
    let last = sel;
    const move = (ev: PointerEvent) => {
      const dt = ((ev.clientX - x0) / width) * span;
      const len = s0.end - s0.start;
      if (kind === "move") {
        const start = tenth(clamp(s0.start + dt, from, from + span - len));
        last = { start, end: tenth(start + len) };
      } else if (kind === "start") last = { start: tenth(clamp(s0.start + dt, Math.max(from, s0.end - max), s0.end - min)), end: s0.end };
      else last = { start: s0.start, end: tenth(clamp(s0.end + dt, s0.start + min, Math.min(from + span, s0.start + max))) };
      onChange(last);
      onSeek?.(kind === "end" ? Math.max(last.start, last.end - 1) : last.start);
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      const edge = span * 0.05;
      if (last.start < from + edge || last.end > from + span - edge) setFrom(windowFor(last, span, duration));
      onSeek?.(last.start);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };

  const frameWidth = width / FRAMES;

  return (
    <div ref={box} className="relative h-14 touch-none overflow-hidden rounded-lg bg-black select-none">
      {storyboard && frameWidth > 0 && (
        <div className="absolute inset-0 flex">
          {Array.from({ length: FRAMES }, (_, i) => {
            const scaled = Math.max(frameWidth, (56 * storyboard.width) / storyboard.height);
            const frame = sprite(storyboard, from + ((i + 0.5) * span) / FRAMES, scaled);
            const [x, y] = frame.style.backgroundPosition.split(" ").map(parseFloat);
            return (
              <div
                key={i}
                className="h-full shrink-0 bg-no-repeat"
                style={{ ...frame.style, width: frameWidth, backgroundPosition: `${x - (scaled - frameWidth) / 2}px ${y - (frame.height - 56) / 2}px` }}
              />
            );
          })}
        </div>
      )}
      <div className="absolute inset-y-0 left-0 bg-black/60" style={{ width: pct(sel.start) }} />
      <div className="absolute inset-y-0 right-0 bg-black/60" style={{ left: pct(sel.end) }} />
      <div
        className={`absolute inset-y-0 rounded-lg border-y-[3px] border-white ${onChange ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ left: pct(sel.start), width: `${((sel.end - sel.start) / span) * 100}%` }}
        onPointerDown={drag("move")}
      >
        {(["start", "end"] as const).map((edge) => (
          <span
            key={edge}
            aria-label={edge === "start" ? "Start" : "End"}
            className={`absolute -inset-y-[3px] grid w-3 place-items-center bg-white ${edge === "start" ? "left-0 rounded-l-lg" : "right-0 rounded-r-lg"} ${onChange ? "cursor-ew-resize" : ""}`}
            onPointerDown={drag(edge)}
          >
            <span className="h-4 w-0.5 rounded-full bg-[#0f0f0f]/60" />
          </span>
        ))}
      </div>
    </div>
  );
}
