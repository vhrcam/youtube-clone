"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { Stats } from "@/components/video/VideoStats";
import { sprite } from "@/components/player/ProgressBar";
import { mediaTime, type Range, seekTo, setRange, type Storyboard } from "@/components/player/store";
import { toast } from "@/components/Toast";
import { createClip, viewClip } from "@/lib/actions/clips";
import { formatAgoShort, formatDuration } from "@/lib/format";
import { shareClip } from "./events";
import { useOtherPanels } from "./useOtherPanels";

const OWN = ["yt:clip"];

type ClipView = { id: string; title: string; start: number; end: number; views: number; createdAt: number; author: { handle: string; name: string; avatar: string | null } };

type Props = { video: { id: string; duration: number; storyboard: Storyboard | null }; clip: ClipView | null; hasChannel: boolean; now: number };

const FRAMES = 6;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const tenth = (v: number) => Math.round(v * 10) / 10;
const windowFor = (sel: Range, span: number, duration: number) => clamp(sel.start - (span - (sel.end - sel.start)) / 2, 0, Math.max(0, duration - span));

function Strip({ duration, storyboard, sel, onChange }: { duration: number; storyboard: Storyboard | null; sel: Range; onChange?: (r: Range) => void }) {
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
      } else if (kind === "start") last = { start: tenth(clamp(s0.start + dt, Math.max(from, s0.end - 60), s0.end - 5)), end: s0.end };
      else last = { start: s0.start, end: tenth(clamp(s0.end + dt, s0.start + 5, Math.min(from + span, s0.start + 60))) };
      onChange(last);
      seekTo(kind === "end" ? Math.max(last.start, last.end - 1) : last.start);
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      const edge = span * 0.05;
      if (last.start < from + edge || last.end > from + span - edge) setFrom(windowFor(last, span, duration));
      seekTo(last.start);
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
            aria-label={edge === "start" ? "Clip start" : "Clip end"}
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

function Times({ sel }: { sel: Range }) {
  return (
    <div className="mt-3 flex items-center justify-between text-xs leading-[18px] text-muted tabular-nums">
      <span>{formatDuration(sel.start)}</span>
      <span className="rounded-lg border border-divider px-3 py-1.5 text-sm leading-5 text-text">{(sel.end - sel.start).toFixed(1)} seconds</span>
      <span>{formatDuration(sel.end)}</span>
    </div>
  );
}

function Frame({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div data-open="" className="flex h-full flex-col overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20">
      <div className="flex h-14 shrink-0 items-center border-b border-divider pr-2 pl-4">
        <h2 className="flex-1 text-xl leading-7 font-bold">{title}</h2>
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-divider p-3">{footer}</div>}
    </div>
  );
}

export default function ClipPanel({ video, clip, hasChannel, now }: Props) {
  const [mode, setMode] = useState<"create" | "view" | null>(clip ? "view" : null);
  const [sel, setSel] = useState<Range>({ start: 0, end: 15 });
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState(hasChannel);
  const counted = useRef(false);
  const active = mode === "create" ? sel : clip;
  const rangeStart = active?.start ?? -1;
  const rangeEnd = active?.end ?? -1;

  useEffect(() => {
    const onClip = (e: Event) => {
      if ((e as CustomEvent<{ videoId: string }>).detail.videoId !== video.id) return;
      const start = clamp(Math.floor(mediaTime()), 0, Math.max(0, video.duration - 15));
      setSel({ start, end: Math.min(video.duration, start + 15) });
      setTitle("");
      setMode("create");
    };
    window.addEventListener("yt:clip", onClip);
    return () => window.removeEventListener("yt:clip", onClip);
  }, [video.id, video.duration]);

  useEffect(() => {
    setRange(rangeStart < 0 ? null : { start: rangeStart, end: rangeEnd });
  }, [rangeStart, rangeEnd]);

  useEffect(() => () => setRange(null), []);

  useEffect(() => {
    if (!clip || counted.current) return;
    counted.current = true;
    void viewClip(clip.id);
  }, [clip]);

  useOtherPanels(mode !== null, OWN, () => setMode(null));

  const cancel = () => setMode(clip ? "view" : null);

  const share = async () => {
    if (!channel) {
      if (!(await openCreateChannel())) return;
      setChannel(true);
    }
    setBusy(true);
    const result = await createClip({ videoId: video.id, title, start: sel.start, end: sel.end });
    setBusy(false);
    if ("error" in result) return toast(result.error);
    cancel();
    shareClip(video.id, { id: result.id, title: title.trim() });
  };

  if (mode === "create")
    return (
      <Frame
        title="Create clip"
        onClose={cancel}
        footer={
          <>
            <button className="h-9 rounded-full px-4 text-sm font-medium hover:bg-chip-hover" onClick={cancel}>
              Cancel
            </button>
            <button
              disabled={!title.trim() || busy}
              className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-white disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f] dark:disabled:text-muted"
              onClick={share}
            >
              Share clip
            </button>
          </>
        }
      >
        <div className="rounded-lg border border-divider px-3 pt-2 pb-1 focus-within:border-blue">
          <textarea
            ref={(el) => el?.focus({ preventScroll: true })}
            rows={2}
            maxLength={140}
            value={title}
            placeholder="Add title (required)"
            className="block w-full resize-none bg-transparent text-sm leading-5 outline-none placeholder:text-muted"
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          />
          <div className="text-right text-xs leading-[18px] text-muted tabular-nums">{title.length}/140</div>
        </div>
        <div className="mt-6">
          <Strip duration={video.duration} storyboard={video.storyboard} sel={sel} onChange={setSel} />
          <Times sel={sel} />
        </div>
      </Frame>
    );

  if (mode === "view" && clip)
    return (
      <Frame title="Clip" onClose={() => setMode(null)}>
        <h3 translate="no" className="text-base leading-[22px] font-bold break-words">{clip.title}</h3>
        <div className="mt-1 text-xs leading-[18px] text-muted">
          <Stats views={clip.views} ago={formatAgoShort(clip.createdAt, now)} />
        </div>
        <Link href={`/@${clip.author.handle}`} className="mt-3 flex items-center gap-2 text-sm leading-5">
          <Avatar src={clip.author.avatar} name={clip.author.name} size={24} />
          <span className="text-muted">Clipped by</span>
          <span translate="no" className="font-medium">{clip.author.name}</span>
        </Link>
        <div className="mt-6">
          <Strip duration={video.duration} storyboard={video.storyboard} sel={clip} />
          <Times sel={clip} />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={`/watch?v=${video.id}&t=${Math.floor(clip.start)}s`}
            className="flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover"
          >
            Watch full video
          </Link>
          <button className="flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover" onClick={() => shareClip(video.id, { id: clip.id, title: clip.title })}>
            Share clip
          </button>
        </div>
      </Frame>
    );

  return null;
}
