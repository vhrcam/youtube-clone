"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { breakHints } from "@/lib/actions/monetization";
import { clock, ClockField, EditorShell, PlayButton, useHls } from "./EditorParts";

type Placement = { auto: boolean; breaks: number[] };
type Break = { id: number; at: number };
type Hints = Awaited<ReturnType<typeof breakHints>>;

const tenth = (t: number) => Math.round(t * 10) / 10;

export default function AdBreaksEditor({ videoId, duration, hls, initial, saving, onSave, onClose }: { videoId: string; duration: number; hls: string; initial: Placement; saving: boolean; onSave: (p: Placement) => void; onClose: () => void }) {
  const [auto, setAuto] = useState(initial.auto);
  const [breaks, setBreaks] = useState<Break[]>(() => initial.breaks.map((at, id) => ({ id, at })));
  const [selected, setSelected] = useState<number | null>(null);
  const [hints, setHints] = useState<Hints | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const nextId = useRef(initial.breaks.length);
  useHls(videoRef, hls, 0);
  useEffect(() => {
    breakHints(videoId).then(setHints).catch(() => {});
  }, [videoId]);

  const sorted = [...breaks].sort((a, b) => a.at - b.at);
  const times = sorted.map((b) => b.at);
  const dirty = auto !== initial.auto || JSON.stringify(times) !== JSON.stringify(initial.breaks);
  const pauses = hints?.pauses ?? [];
  const abrupt = (at: number) => pauses.length > 0 && !pauses.some(([a, b]) => at >= a - 0.75 && at <= b + 0.75);
  const pct = (t: number) => `${(t / duration) * 100}%`;
  const inside = (t: number) => tenth(Math.min(duration - 1, Math.max(1, t)));

  const change = (list: Break[]) => {
    setAuto(false);
    setBreaks(list);
  };
  const move = (id: number, at: number) => {
    setAuto(false);
    setBreaks((list) => list.map((b) => (b.id === id ? { ...b, at: inside(at) } : b)));
  };
  const seek = (t: number) => {
    if (videoRef.current) videoRef.current.currentTime = t;
    setTime(t);
  };
  const pick = (b: Break) => {
    setSelected(b.id);
    seek(b.at);
  };
  const add = () => {
    const b = { id: nextId.current++, at: inside(time) };
    change([...breaks, b]);
    setSelected(b.id);
  };
  const remove = (id: number) => {
    change(breaks.filter((b) => b.id !== id));
    setSelected(null);
  };
  const placeAuto = () => {
    if (!hints) return;
    setBreaks(hints.at.map((at) => ({ id: nextId.current++, at })));
    setAuto(true);
    setSelected(null);
  };

  const drag = (e: React.PointerEvent, b: Break) => {
    e.preventDefault();
    e.stopPropagation();
    pick(b);
    const track = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const reach = duration / 200;
    const onMove = (ev: PointerEvent) => {
      const t = ((ev.clientX - track.left) / track.width) * duration;
      const near = pauses.map(([a, z]) => (a + z) / 2).filter((m) => Math.abs(m - t) <= reach).sort((x, y) => Math.abs(x - t) - Math.abs(y - t))[0];
      move(b.id, near ?? t);
      seek(inside(near ?? t));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <EditorShell title="Mid-roll ad breaks" dirty={dirty} saving={saving} onSave={() => onSave({ auto, breaks: times })} onClose={onClose}>
      <aside className="flex w-[360px] shrink-0 flex-col border-r border-studio-border bg-studio-card">
        <div className="flex gap-1 border-b border-studio-border p-3">
          <button onClick={add} className="flex h-9 items-center gap-1 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            <Icon name="add" size={20} />
            Ad break
          </button>
          <button disabled={!hints || auto} onClick={placeAuto} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent">
            Place automatically
          </button>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto p-3">
          {sorted.map((b) => (
            <div key={b.id} className={`rounded ${b.id === selected ? "bg-hover" : ""}`}>
              <div className="flex items-center pr-1">
                <button onClick={() => pick(b)} className="flex min-w-0 flex-1 items-center gap-3 rounded px-2 py-2 text-left hover:bg-hover">
                  <Icon name="purchases" size={20} className={`shrink-0 ${abrupt(b.at) ? "text-[#f9ab00]" : "text-muted"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm tabular-nums">{clock(b.at)}</span>
                    {abrupt(b.at) && <span className="block text-xs text-muted">May interrupt viewers</span>}
                  </span>
                </button>
                <button onClick={() => remove(b.id)} aria-label={`Delete ad break at ${clock(b.at)}`} className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="trash" size={20} />
                </button>
              </div>
              {b.id === selected && (
                <div className="px-2 pb-2">
                  <ClockField
                    label="Time"
                    value={b.at}
                    min={1}
                    max={duration - 1}
                    onChange={(at) => {
                      move(b.id, at);
                      seek(at);
                    }}
                  />
                </div>
              )}
            </div>
          ))}
          {!sorted.length && <p className="px-2 py-4 text-[13px] text-muted">No ad breaks yet. Move to a spot in the video and add one, or have them placed for you.</p>}
        </div>
        <p className="border-t border-studio-border p-4 text-xs text-muted">{auto ? "Ad breaks are placed at natural pauses in your video." : "Viewers won't see an ad at every break. Breaks at natural pauses are less disruptive."}</p>
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-[880px]">
          <video
            ref={videoRef}
            playsInline
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            className="aspect-video w-full bg-black object-contain"
          />
          <div className="mt-2 flex items-center gap-2">
            <PlayButton videoRef={videoRef} playing={playing} />
            <span className="text-sm tabular-nums">
              {clock(time)} / {clock(duration)}
            </span>
          </div>
          <div className="mt-2 rounded bg-studio-card px-4 pt-9 pb-3">
            <div
              className="relative h-8 cursor-pointer rounded-sm bg-hover"
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                seek(Math.min(duration, Math.max(0, ((e.clientX - box.left) / box.width) * duration)));
              }}
            >
              {pauses.map(([a, b]) => (
                <span key={a} className="pointer-events-none absolute bottom-0 h-2 min-w-px bg-[#2ba640]" style={{ left: pct(a), width: pct(b - a) }} />
              ))}
              {sorted.map((b) => (
                <span key={`line-${b.id}`} className={`pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 ${b.id === selected ? "bg-blue" : "bg-[#f9ab00]"}`} style={{ left: pct(b.at) }} />
              ))}
              {sorted.map((b) => (
                <span
                  key={b.id}
                  onPointerDown={(e) => drag(e, b)}
                  onClick={(e) => e.stopPropagation()}
                  title={`Ad break at ${clock(b.at)}`}
                  className={`absolute -top-7 flex size-6 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full ${b.id === selected ? "bg-blue text-white dark:text-[#0f0f0f]" : "bg-[#f9ab00] text-[#0f0f0f]"}`}
                  style={{ left: pct(b.at) }}
                >
                  <Icon name="purchases" size={16} />
                </span>
              ))}
              <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#ff0000]" style={{ left: pct(time) }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
              <span>0:00</span>
              {pauses.length > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-3 bg-[#2ba640]" />
                  Natural pauses
                </span>
              )}
              <span>{clock(duration)}</span>
            </div>
          </div>
        </div>
      </div>
    </EditorShell>
  );
}
