"use client";

import { type ReactNode, type RefObject, useEffect, useState } from "react";
import type { Fix, Range } from "@/lib/editTypes";
import { formatDuration } from "@/lib/format";
import type { Storyboard } from "@/lib/videos";
import { Handle, Outlet, pull, useClock, useEditor, useTime } from "./context";
import { FilmIcon, NoteIcon } from "./icons";

export const HEAD = 136;
export const PAD = 24;
const STEPS = [1 / 3, 1, 3, 5, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const TICK = 180;
const FILM = 36;
export const ROW = 28;

function Track({ height, className = "", children }: { height: number; className?: string; children: ReactNode }) {
  const { video, from, scale, seek } = useEditor();
  const scrub = (e: React.PointerEvent) => {
    const t = from + (e.clientX - e.currentTarget.getBoundingClientRect().left - PAD) / scale;
    if (!e.button) seek(t);
    pull(e, (dx) => seek(t + dx / scale));
  };
  return (
    <div onPointerDown={scrub} className={`grow cursor-pointer touch-pan-y ${className}`} style={{ paddingInline: PAD }}>
      <div className="relative" style={{ height, width: (video.duration - from) * scale }}>
        {children}
      </div>
    </div>
  );
}

export function Lane({ icon, action, active = false, rows = 1, children }: { icon: ReactNode; action?: ReactNode; active?: boolean; rows?: number; children?: ReactNode }) {
  return (
    <div className="flex w-max min-w-full border-b border-studio-border">
      <div
        className={`sticky left-0 z-20 flex shrink-0 items-start justify-between border-r border-l-4 border-r-studio-border bg-(--surface) pr-2 pl-5 ${active ? "border-l-text" : "border-l-transparent"}`}
        style={{ width: HEAD }}
      >
        <span className="flex h-12 items-center">{icon}</span>
        <span className="flex h-12 items-center">{action}</span>
      </div>
      <Track height={48 + (Math.max(1, rows) - 1) * ROW}>{children}</Track>
    </div>
  );
}

function Film({ sheets }: { sheets: Storyboard }) {
  const { video, from, scale } = useEditor();
  const seconds = video.duration - from;
  const tiles = Math.max(1, Math.round((seconds * scale) / ((FILM * sheets.width) / sheets.height)));
  const tile = (seconds * scale) / tiles;
  const per = sheets.cols * sheets.rows;
  return (
    <div className="absolute inset-x-0 top-1.5 overflow-hidden rounded bg-chip" style={{ height: FILM }}>
      {tile > 0 &&
        Array.from({ length: tiles }, (_, i) => {
          const index = Math.min(sheets.count - 1, Math.floor((from + ((i + 0.5) * seconds) / tiles) / sheets.interval));
          const k = index % per;
          return (
            <span
              key={i}
              className="absolute inset-y-0 border-r border-(--surface)"
              style={{
                left: i * tile,
                width: tile,
                backgroundImage: `url(${sheets.url.replace("{n}", String(Math.floor(index / per)))})`,
                backgroundSize: `${sheets.cols * tile}px ${sheets.rows * FILM}px`,
                backgroundPosition: `-${(k % sheets.cols) * tile}px -${Math.floor(k / sheets.cols) * FILM}px`,
              }}
            />
          );
        })}
    </div>
  );
}

export function Wave({ src, className, style }: { src: string; className?: string; style?: React.CSSProperties }) {
  const [levels, setLevels] = useState<number[]>([]);
  useEffect(() => {
    const stop = new AbortController();
    fetch(src, { signal: stop.signal })
      .then((r) => r.arrayBuffer())
      .then((data) => setLevels(Array.from(new Uint8Array(data), (n) => Math.max(2, n))))
      .catch(() => {});
    return () => stop.abort();
  }, [src]);
  const points = [...levels.map((n, i) => `${i},${128 - n}`), ...levels.map((n, i) => `${i},${128 + n}`).reverse()];
  return (
    <svg viewBox={`0 0 ${Math.max(1, levels.length - 1)} 256`} preserveAspectRatio="none" className={className} style={style} aria-hidden>
      <polygon points={points.join(" ")} fill="currentColor" />
    </svg>
  );
}

export const Mark = ({ className = "" }: { className?: string }) => <span className={`block h-[26px] w-2 [clip-path:polygon(0_0,100%_0,100%_75%,0_100%)] ${className}`} />;

export function Flag({ label, at, max, selected, bad = false, onPick, onChange }: { label: string; at: number; max: number; selected: boolean; bad?: boolean; onPick: () => void; onChange?: (t: number, tag: string) => void }) {
  const { from, scale } = useEditor();
  return (
    <Handle label={label} value={at} min={0} max={max} onPick={onPick} onChange={onChange} className={`group absolute top-[11px] ${onChange ? "cursor-grab" : "cursor-pointer"}`} style={{ left: (at - from) * scale }}>
      <Mark className={bad ? "bg-[#ff4e45]" : selected ? "bg-text" : "bg-muted group-hover:bg-text"} />
    </Handle>
  );
}

export type Part = "all" | "start" | "end";

export function Bar({
  name,
  range: [a, b],
  row = 0,
  selected,
  limits: [min, max],
  reach: [first, last] = [min, max],
  least,
  tools,
  onPick,
  onChange,
  children,
}: {
  name: string;
  range: Range;
  row?: number;
  selected: boolean;
  limits: Range;
  reach?: Range;
  least: number;
  tools?: ReactNode;
  onPick: () => void;
  onChange: (range: Range, tag: string, part: Part) => void;
  children?: ReactNode;
}) {
  const { from, scale } = useEditor();
  const edge = "absolute inset-y-0 w-2 cursor-ew-resize";
  return (
    <div className="absolute" style={{ left: (a - from) * scale, width: (b - a) * scale, top: 12 + row * ROW, height: 24 }}>
      <Handle
        label={name}
        value={a}
        min={min}
        max={max - (b - a)}
        onPick={onPick}
        onChange={(t, tag) => onChange([t, t + b - a], tag, "all")}
        className={`flex size-full cursor-grab items-center overflow-hidden rounded-sm px-2 text-[13px] whitespace-nowrap text-cta-text ${selected ? "bg-cta" : "bg-muted"}`}
      >
        {children}
      </Handle>
      {tools && (b - a) * scale > 120 && <span className="absolute inset-y-0 right-2 flex items-center text-cta-text">{tools}</span>}
      <Handle label={`${name} start`} value={a} min={first} max={b - least} onPick={onPick} onChange={(t, tag) => onChange([t, b], tag, "start")} className={`${edge} left-0`} />
      <Handle label={`${name} end`} value={b} min={a + least} max={last} onPick={onPick} onChange={(t, tag) => onChange([a, t], tag, "end")} className={`${edge} right-0`} />
    </div>
  );
}

export function Band({ range: [a, b], row = 0, className = "bg-[#909090] dark:bg-[#717171]", children }: { range: Range; row?: number; className?: string; children?: ReactNode }) {
  const { from, scale } = useEditor();
  return (
    <span className={`absolute flex items-center overflow-hidden rounded-sm px-2 text-[13px] whitespace-nowrap ${className}`} style={{ left: (a - from) * scale, width: (b - a) * scale, top: 12 + row * ROW, height: 24 }}>
      {children}
    </span>
  );
}

export function Claimed({ range: [a, b] }: { range: Range }) {
  const { from, scale } = useEditor();
  return <span title="Claimed content" className="absolute top-1.5 h-9 rounded bg-[#ff4e45]/30" style={{ left: (a - from) * scale, width: (b - a) * scale }} />;
}

export const ClaimNote = ({ fix: { title, range } }: { fix: Fix }) => (
  <p className="shrink-0 border-b border-studio-border px-6 py-3 text-muted">
    <span className="font-medium text-text">{`Claimed content: ${title}, ${formatDuration(range[0])} – ${formatDuration(range[1])}. `}</span>
    If some of it stays in your video, the claim won&apos;t be removed.
  </p>
);

export function Sound() {
  const { video, from, scale } = useEditor();
  return (
    <span className="absolute inset-x-0 top-1.5 h-9 overflow-hidden text-[#909090]">
      <Wave src={video.wave} className="absolute inset-y-0 h-full" style={{ left: -from * scale, width: video.duration * scale }} />
    </span>
  );
}

function Ruler() {
  const { video, from, scale } = useEditor();
  const { clock } = useClock();
  const x = (t: number) => (t - from) * scale;
  const end = x(video.duration);
  const step = STEPS.find((s) => s * scale >= TICK) ?? STEPS[STEPS.length - 1];
  const first = Math.ceil(from / step);
  const all = scale > 0 ? Array.from({ length: Math.max(0, Math.ceil(video.duration / step) - first) }, (_, i) => (first + i) * step) : [];
  const room = video.duration < 3600 ? 94 : 130;
  const ticks = all.filter((t) => t === from || end - x(t) >= room);
  return (
    <div className="flex w-max min-w-full">
      <div className="sticky left-0 z-20 shrink-0 bg-(--surface)" style={{ width: HEAD }} />
      <Track height={43} className="text-xs leading-3 text-muted tabular-nums">
        {ticks.map((t) => (
          <span key={t} className="absolute top-1.5 bottom-0 border-l border-studio-border pl-[5px]" style={{ left: x(t) }}>
            <span className={end - x(t) < room + 36 && t > from ? "opacity-50" : ""}>{clock(t)}</span>
          </span>
        ))}
        <span className="absolute top-1.5 right-0 bottom-0 border-r border-studio-border pr-[5px]">{clock(video.duration)}</span>
      </Track>
    </div>
  );
}

function Playhead({ view }: { view: RefObject<HTMLDivElement | null> }) {
  const { playing, from, scale } = useEditor();
  const time = useTime();
  const x = HEAD + PAD + (time - from) * scale;
  useEffect(() => {
    const el = view.current;
    if (playing && el && x > el.scrollLeft + el.clientWidth) el.scrollTo({ left: x - HEAD - PAD });
  }, [playing, x, view]);
  if (time < from) return null;
  return (
    <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-px bg-muted" style={{ translate: `${x}px` }}>
      <span className="absolute top-[15px] -left-[3px] size-[7px] rounded-full bg-text" />
    </div>
  );
}

export default function Timeline({ view, dialog, sound, children }: { view: RefObject<HTMLDivElement | null>; dialog: boolean; sound: boolean; children: ReactNode }) {
  const { video, player, from, scale } = useEditor();
  useEffect(() => {
    const el = view.current;
    if (el && player.current) el.scrollTo({ left: (player.current.currentTime - from) * scale - (el.clientWidth - HEAD) / 2 });
  }, [view, player, from, scale]);
  const film = (
    <Lane key="film" icon={<FilmIcon />}>
      {video.storyboard && <Film sheets={video.storyboard} />}
    </Lane>
  );
  const audio = sound && (
    <Lane key="sound" icon={<NoteIcon />}>
      <Sound />
    </Lane>
  );
  return (
    <div ref={view} className="min-h-0 flex-1 overflow-auto">
      <div className="relative w-max min-w-full select-none">
        <Ruler />
        <div className="border-t border-studio-border">
          <Outlet name="lanes">{children}</Outlet>
          <div className="relative">
            {dialog ? [film, audio] : [audio, film]}
            <Outlet name="cover" className="pointer-events-none absolute inset-y-0" style={{ left: HEAD + PAD, width: (video.duration - from) * scale }} />
          </div>
        </div>
        <Playhead view={view} />
      </div>
    </div>
  );
}
