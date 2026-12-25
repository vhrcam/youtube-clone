"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { Quiz } from "@/lib/quizTypes";
import type { Storyboard } from "@/lib/videos";
import { frameClock } from "./clock";
import { FilmIcon, QuizIcon } from "./icons";

const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600];
const TICK = 150;
const FILM = 34;

function Film({ sheets, width, duration }: { sheets: Storyboard; width: number; duration: number }) {
  const tiles = Math.max(1, Math.round(width / ((FILM * sheets.width) / sheets.height)));
  const tile = width / tiles;
  const per = sheets.cols * sheets.rows;
  return Array.from({ length: tiles }, (_, i) => {
    const index = Math.min(sheets.count - 1, Math.floor(((i + 0.5) * duration) / tiles / sheets.interval));
    const k = index % per;
    return (
      <span
        key={i}
        className="absolute inset-y-0 border-r border-studio-card"
        style={{
          left: i * tile,
          width: tile,
          backgroundImage: `url(${sheets.url.replace("{n}", String(Math.floor(index / per)))})`,
          backgroundSize: `${sheets.cols * tile}px ${sheets.rows * FILM}px`,
          backgroundPosition: `-${(k % sheets.cols) * tile}px -${Math.floor(k / sheets.cols) * FILM}px`,
        }}
      />
    );
  });
}

export default function Timeline({
  duration,
  time,
  zoom,
  quizzes,
  open,
  locked,
  storyboard,
  audio,
  onSeek,
  onPick,
  onMove,
}: {
  duration: number;
  time: number;
  zoom: number;
  quizzes: Quiz[];
  open: string | null;
  locked: (id: string) => boolean;
  storyboard: Storyboard | null;
  audio: string | null;
  onSeek: (t: number) => void;
  onPick: (id: string) => void;
  onMove: (id: string, at: number, first: boolean) => void;
}) {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setRoom(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const latest = useRef(time);
  useEffect(() => {
    latest.current = time;
  }, [time]);
  useEffect(() => {
    const el = view.current;
    if (el && zoom > 1) el.scrollLeft = (latest.current / duration) * el.clientWidth * zoom - el.clientWidth / 2;
  }, [zoom, duration]);

  const width = Math.max(0, room - 48) * zoom;
  const x = (t: number) => (t / Math.max(1, duration)) * width;
  const at = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return Math.min(duration, Math.max(0, ((clientX - r.left) / r.width) * duration));
  };
  const follow = (move: (t: number) => void) => {
    const onMovePointer = (e: PointerEvent) => move(at(e.clientX));
    const stop = () => {
      window.removeEventListener("pointermove", onMovePointer);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", onMovePointer);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };
  const scrub = (e: React.PointerEvent) => {
    if (e.button) return;
    e.preventDefault();
    onSeek(at(e.clientX));
    follow(onSeek);
  };
  const grab = (e: React.PointerEvent, id: string) => {
    if (e.button) return;
    e.stopPropagation();
    onPick(id);
    if (locked(id)) return;
    let first = true;
    follow((t) => {
      onMove(id, t, first);
      first = false;
    });
  };

  const step = STEPS.find((s) => x(s) >= TICK) ?? STEPS[STEPS.length - 1];
  const ticks = width ? Array.from({ length: Math.ceil(duration / step) }, (_, i) => i * step).filter((t) => x(duration) - x(t) > 70 || t === 0) : [];
  const lane = "flex h-12 items-center border-b border-l-4 border-b-studio-border pl-4";

  return (
    <div className="flex pb-5 select-none">
      <div className="w-[136px] shrink-0 border-r border-studio-border pt-10">
        <div className={`${lane} border-l-text`}>
          <QuizIcon />
        </div>
        <div className={`${lane} border-l-transparent`}>
          <FilmIcon />
        </div>
        <div className={`${lane} border-l-transparent`}>
          <Icon name="music" />
        </div>
      </div>
      <div ref={view} className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div ref={track} onPointerDown={scrub} className="relative mx-6 cursor-pointer touch-none" style={{ width }}>
          <div className="relative h-10 text-xs text-muted tabular-nums">
            {ticks.map((t) => (
              <span key={t} className="absolute top-1 bottom-0 border-l border-studio-border pl-1" style={{ left: x(t) }}>
                {frameClock(t)}
              </span>
            ))}
            <span className="absolute top-1 right-0 bottom-0 border-r border-studio-border pr-1">{frameClock(duration)}</span>
          </div>
          <div className="relative h-12 border-b border-studio-border">
            {quizzes.map((q, i) => (
              <button
                key={q.id}
                aria-label={`Quiz ${i + 1} at ${frameClock(q.at)}`}
                onPointerDown={(e) => grab(e, q.id)}
                className={`absolute top-2 h-[30px] w-2 bg-text [clip-path:polygon(0_0,100%_0,100%_75%,0_100%)] ${open === q.id ? "" : "opacity-50 hover:opacity-100"} ${locked(q.id) ? "" : "cursor-grab"}`}
                style={{ left: x(q.at) }}
              />
            ))}
          </div>
          <div className="flex h-12 items-center border-b border-studio-border">
            <div className="relative w-full overflow-hidden bg-hover" style={{ height: FILM }}>
              {storyboard && width > 0 && <Film sheets={storyboard} width={width} duration={duration} />}
            </div>
          </div>
          <div className="flex h-12 items-center border-b border-studio-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {audio && <img src={audio} alt="" draggable={false} className="h-8 w-full" />}
          </div>
          <div className="pointer-events-none absolute inset-y-0 z-10 w-px bg-muted" style={{ left: x(time) }}>
            <span className="absolute top-3 -left-[3px] size-[7px] rounded-full bg-text" />
          </div>
        </div>
      </div>
    </div>
  );
}
