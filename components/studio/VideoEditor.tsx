"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/watch/Modal";
import { revertVideoEdit, saveVideoEdit, videoEditState } from "@/lib/actions/editor";
import type { EditState, Range } from "@/lib/editor";
import type { Storyboard } from "@/lib/videos";
import { clock, ClockField, PlayButton, useHls } from "./EditorParts";

type Video = { id: string; duration: number; hls: string; storyboard: Storyboard | null; blocked: string | null };

function keptLength(duration: number, removed: Range[]) {
  let at = 0;
  let total = 0;
  for (const [a, b] of removed) {
    if (a > at) total += a - at;
    at = Math.max(at, b);
  }
  return total + Math.max(0, duration - at);
}

const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800];
const BAR = 60;

function Timeline({
  duration,
  storyboard,
  time,
  trimming,
  trim,
  cuts,
  onSeek,
  onTrim,
  onCut,
}: {
  duration: number;
  storyboard: Storyboard | null;
  time: number;
  trimming: boolean;
  trim: Range;
  cuts: Range[];
  onSeek: (t: number) => void;
  onTrim: (r: Range) => void;
  onCut: (i: number, r: Range) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const x = (t: number) => (t / duration) * width;
  const at = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(duration, Math.max(0, ((clientX - r.left) / r.width) * duration));
  };
  const start = (e: React.PointerEvent) => {
    e.preventDefault();
    const [kind, n, edge] = ((e.target as HTMLElement).dataset.drag ?? "seek").split(":");
    const i = Number(n);
    const move = (t: number) => {
      if (kind === "trim") onTrim(edge === "start" ? [Math.min(t, trim[1] - 1), trim[1]] : [trim[0], Math.max(t, trim[0] + 1)]);
      else if (kind === "cut") onCut(i, edge === "start" ? [Math.min(t, cuts[i][1] - 0.5), cuts[i][1]] : [cuts[i][0], Math.max(t, cuts[i][0] + 0.5)]);
      else onSeek(t);
    };
    move(at(e.clientX));
    const onMove = (ev: PointerEvent) => move(at(ev.clientX));
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };
  const step = STEPS.find((s) => x(s) >= 72) ?? STEPS[STEPS.length - 1];
  const ticks = width ? Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => i * step) : [];
  const sb = storyboard;
  const tiles = sb && width ? Math.max(1, Math.round(width / ((BAR * sb.width) / sb.height))) : 0;
  const tileW = tiles ? width / tiles : 0;
  const handle = "absolute top-0 bottom-0 z-10 w-3 cursor-ew-resize bg-blue";
  return (
    <div className="px-4 pb-4">
      <div className="relative h-6 text-[11px] text-muted tabular-nums">
        {ticks.map((t) => (
          <span key={t} className="absolute top-1 -translate-x-1/2 first:translate-x-0" style={{ left: x(t) }}>
            {clock(t)}
          </span>
        ))}
      </div>
      <div ref={bar} onPointerDown={start} className="relative cursor-pointer touch-none overflow-hidden rounded bg-black select-none" style={{ height: BAR }}>
        {sb &&
          Array.from({ length: tiles }, (_, i) => {
            const index = Math.min(sb.count - 1, Math.floor(((i + 0.5) * duration) / tiles / sb.interval));
            const per = sb.cols * sb.rows;
            const k = index % per;
            return (
              <span
                key={i}
                className="absolute top-0"
                style={{
                  left: i * tileW,
                  width: tileW,
                  height: BAR,
                  backgroundImage: `url(${sb.url.replace("{n}", String(Math.floor(index / per)))})`,
                  backgroundSize: `${sb.cols * tileW}px ${sb.rows * BAR}px`,
                  backgroundPosition: `-${(k % sb.cols) * tileW}px -${Math.floor(k / sb.cols) * BAR}px`,
                }}
              />
            );
          })}
        <span className="absolute inset-y-0 left-0 bg-black/70" style={{ width: x(trim[0]) }} />
        <span className="absolute inset-y-0 right-0 bg-black/70" style={{ width: width - x(trim[1]) }} />
        {cuts.map(([a, b], i) => (
          <span key={i} className={`absolute inset-y-0 bg-black/70 ${trimming ? "border-y-2 border-blue" : ""}`} style={{ left: x(a), width: x(b) - x(a) }}>
            {trimming && (
              <>
                <span data-drag={`cut:${i}:start`} className={`${handle} left-0 rounded-l`} />
                <span data-drag={`cut:${i}:end`} className={`${handle} right-0 rounded-r`} />
              </>
            )}
          </span>
        ))}
        {trimming && (
          <span className="pointer-events-none absolute inset-y-0 rounded border-y-2 border-blue" style={{ left: x(trim[0]), width: x(trim[1]) - x(trim[0]) }}>
            <span data-drag="trim:0:start" className={`${handle} pointer-events-auto left-0 rounded-l`} />
            <span data-drag="trim:0:end" className={`${handle} pointer-events-auto right-0 rounded-r`} />
          </span>
        )}
        <span className="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]" style={{ left: x(time) }} />
      </div>
    </div>
  );
}

export default function VideoEditor({ video, initial }: { video: Video; initial: EditState }) {
  const router = useRouter();
  const ref = useRef<HTMLVideoElement>(null);
  useHls(ref, video.hls, 0);
  const { duration } = video;
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [trimming, setTrimming] = useState(false);
  const [trim, setTrim] = useState<Range>([0, duration]);
  const [cuts, setCuts] = useState<Range[]>([]);
  const [state, setState] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [reverting, setReverting] = useState(false);
  const removed = useMemo(
    () => [...(trim[0] > 0 ? [[0, trim[0]] as Range] : []), ...cuts, ...(trim[1] < duration ? [[trim[1], duration] as Range] : [])].sort((a, b) => a[0] - b[0]),
    [trim, cuts, duration],
  );
  const dirty = removed.some(([a, b]) => b - a > 0.05);
  const length = keptLength(duration, removed);
  const processing = state.status === "processing";
  const locked = processing || Boolean(video.blocked);

  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(async () => {
      const next = await videoEditState(video.id);
      if (!next) return;
      setState(next);
      if (next.status === "processing") return;
      clearInterval(timer);
      if (next.status === "idle") {
        toast("Your changes are live");
        router.refresh();
      } else toast("Your changes couldn't be processed. Try again.");
    }, 2000);
    return () => clearInterval(timer);
  }, [processing, video.id, router]);

  const seek = (t: number) => {
    if (ref.current) ref.current.currentTime = t;
    setTime(t);
  };
  const onTime = () => {
    const v = ref.current;
    if (!v) return;
    const hole = dirty && !v.seeking ? removed.find(([a, b]) => v.currentTime >= a && v.currentTime < b - 0.05) : undefined;
    if (hole) {
      if (hole[1] >= duration - 0.05) v.pause();
      else v.currentTime = hole[1];
    }
    setTime(v.currentTime);
  };
  const reset = () => {
    setTrim([0, duration]);
    setCuts([]);
    setTrimming(false);
  };
  const save = async () => {
    setSaving(true);
    const res = await saveVideoEdit(video.id, trim, cuts);
    setSaving(false);
    if (res.error) return toast(res.error);
    if (res.state) setState(res.state);
    reset();
  };
  const revert = async () => {
    const res = await revertVideoEdit(video.id);
    if (res.error) return toast(res.error);
    if (res.state) setState(res.state);
    reset();
  };
  const newCut = () => {
    const start = Math.min(Math.max(time, trim[0]), Math.max(trim[0], trim[1] - 5));
    setCuts([...cuts, [start, Math.min(trim[1], start + 5)]]);
    setTrimming(true);
  };
  const button = "flex h-9 items-center gap-2 rounded-sm px-3 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent";

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="flex-1 text-[25px] font-medium">Video editor</h1>
        {state.edited && (
          <button disabled={locked} onClick={() => setReverting(true)} className={button}>
            Revert to original
          </button>
        )}
        <button disabled={!dirty} onClick={reset} className={button}>
          Discard changes
        </button>
        <button disabled={!dirty || saving || locked} onClick={save} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
          Save
        </button>
      </div>
      {(processing || state.status === "failed" || video.blocked) && (
        <div className="mt-4 flex items-start gap-3 rounded-lg bg-studio-card p-4 text-sm">
          <Icon name="info" className="shrink-0 text-muted" />
          <div className="flex-1">
            {processing ? (
              <>
                <p className="font-medium">Processing changes… {state.progress}%</p>
                <p className="mt-1 text-muted">Your video stays available in its original form until your changes are done. You can leave this page.</p>
                <div className="mt-3 h-1 overflow-hidden rounded bg-hover">
                  <div className="h-full bg-blue transition-[width]" style={{ width: `${state.progress}%` }} />
                </div>
              </>
            ) : state.status === "failed" ? (
              <p>Your last changes couldn&apos;t be processed. Try again.</p>
            ) : (
              <p>{video.blocked}</p>
            )}
          </div>
        </div>
      )}
      <div className="mx-auto mt-6 w-full max-w-[720px]">
        <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
          <video
            ref={ref}
            playsInline
            onTimeUpdate={onTime}
            onSeeked={onTime}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            className="absolute inset-0 size-full object-contain"
          />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <PlayButton videoRef={ref} playing={playing} />
          <span className="text-sm tabular-nums">
            {clock(time)} / {clock(duration)}
          </span>
          {dirty && <span className="ml-auto text-[13px] text-muted">New length: {clock(length)}</span>}
        </div>
      </div>
      <div className="mt-6 rounded-lg border border-studio-border bg-studio-card">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          {trimming ? (
            <>
              <button onClick={newCut} className={button}>
                <Icon name="add" size={20} />
                New cut
              </button>
              <button
                disabled={!cuts.length && trim[0] === 0 && trim[1] === duration}
                onClick={() => {
                  setCuts([]);
                  setTrim([0, duration]);
                }}
                className={button}
              >
                Clear all
              </button>
              <button
                onClick={() => {
                  seek(trim[0]);
                  ref.current?.play().catch(() => {});
                }}
                className={button}
              >
                Preview
              </button>
              <button onClick={() => setTrimming(false)} className={`${button} ml-auto text-blue`}>
                Done
              </button>
            </>
          ) : (
            <button disabled={locked} onClick={() => setTrimming(true)} className={button}>
              <Icon name="clip" size={20} />
              Trim &amp; cut
            </button>
          )}
        </div>
        <Timeline
          duration={duration}
          storyboard={video.storyboard}
          time={time}
          trimming={trimming}
          trim={trim}
          cuts={cuts}
          onSeek={seek}
          onTrim={setTrim}
          onCut={(i, r) => setCuts(cuts.map((c, j) => (j === i ? r : c)))}
        />
        {trimming && (
          <div className="grid gap-3 border-t border-studio-border px-4 py-4 sm:grid-cols-2">
            <ClockField label="Start" value={trim[0]} min={0} max={trim[1] - 1} onChange={(t) => setTrim([t, trim[1]])} />
            <ClockField label="End" value={trim[1]} min={trim[0] + 1} max={duration} onChange={(t) => setTrim([trim[0], t])} />
            {cuts.map(([a, b], i) => (
              <div key={i} className="flex items-center gap-2 sm:col-span-2">
                <span className="w-14 shrink-0 text-sm text-muted">Cut {i + 1}</span>
                <div className="grid flex-1 grid-cols-2 gap-2">
                  <ClockField label="From" value={a} min={trim[0]} max={b} onChange={(t) => setCuts(cuts.map((c, j) => (j === i ? [t, b] : c)))} />
                  <ClockField label="To" value={b} min={a} max={trim[1]} onChange={(t) => setCuts(cuts.map((c, j) => (j === i ? [a, t] : c)))} />
                </div>
                <button aria-label="Remove cut" onClick={() => setCuts(cuts.filter((_, j) => j !== i))} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="trash" className="text-muted" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {reverting && (
        <Confirm title="Revert to original?" action="Revert" onConfirm={revert} onClose={() => setReverting(false)}>
          <p>This undoes every change you saved in the editor. Your video will be processed again and stays available in its current form until that&apos;s done.</p>
        </Confirm>
      )}
    </div>
  );
}
