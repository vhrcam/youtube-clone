"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/watch/Modal";
import { revertVideoEdit, saveVideoEdit, videoEditState } from "@/lib/actions/editor";
import type { Blur, EditState, Range } from "@/lib/editor";
import type { Storyboard } from "@/lib/videos";
import { clock, ClockField, PlayButton, useHls } from "./EditorParts";

type Video = { id: string; duration: number; hls: string; storyboard: Storyboard | null; blocked: string | null };
export type EditorTrack = { id: string; kind: "music" | "sfx"; title: string; artist: string | null; genre: string | null; duration: number; attribution: string | null; url: string };
type Lane = { start: number; length: number; title: string };

function AudioPicker({ tracks, onAdd, onClose }: { tracks: EditorTrack[]; onAdd: (t: EditorTrack) => void; onClose: () => void }) {
  const [kind, setKind] = useState<EditorTrack["kind"]>("music");
  const [playing, setPlaying] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const toggle = (t: EditorTrack) => {
    const a = player.current;
    if (!a) return;
    if (playing === t.id) {
      a.pause();
      setPlaying(null);
    } else {
      a.src = t.url;
      a.play().catch(() => {});
      setPlaying(t.id);
    }
  };
  return (
    <div role="dialog" aria-label="Audio" className="fixed top-16 right-0 bottom-0 z-40 flex w-[min(400px,100%)] flex-col border-l border-studio-border bg-studio-card shadow-xl">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-studio-border pr-2 pl-4">
        <h2 className="flex-1 text-base font-medium">Audio</h2>
        <button aria-label="Close" onClick={onClose} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      <div className="flex gap-2 px-4 py-3">
        {(["music", "sfx"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`h-8 rounded-lg px-3 text-sm font-medium ${k === kind ? "bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]" : "bg-chip hover:bg-chip-hover"}`}
          >
            {k === "music" ? "Music" : "Sound effects"}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto pb-4">
        {tracks
          .filter((t) => t.kind === kind)
          .map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-4 py-2 hover:bg-hover">
              <button onClick={() => toggle(t)} aria-label={playing === t.id ? "Pause" : "Play"} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip hover:bg-chip-hover">
                <Icon name={playing === t.id ? "pause" : "playSmall"} size={20} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{t.title}</p>
                <p className="truncate text-xs text-muted">{[t.artist, t.genre].filter(Boolean).join(" • ")}</p>
              </div>
              <span className="text-xs text-muted tabular-nums">{clock(t.duration)}</span>
              <button
                onClick={() => {
                  player.current?.pause();
                  onAdd(t);
                }}
                className="h-8 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover"
              >
                Add
              </button>
            </div>
          ))}
      </div>
      <audio ref={player} onEnded={() => setPlaying(null)} />
    </div>
  );
}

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
  audio,
  onAudio,
  blurs,
  onBlur,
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
  audio: Lane | null;
  onAudio: (start: number) => void;
  blurs: Range[];
  onBlur: (i: number, r: Range) => void;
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
    const grab = kind === "audio" && audio ? at(e.clientX) - audio.start : kind === "blur" && blurs[i] ? at(e.clientX) - blurs[i][0] : 0;
    const move = (t: number) => {
      if (kind === "trim") onTrim(edge === "start" ? [Math.min(t, trim[1] - 1), trim[1]] : [trim[0], Math.max(t, trim[0] + 1)]);
      else if (kind === "cut") onCut(i, edge === "start" ? [Math.min(t, cuts[i][1] - 0.5), cuts[i][1]] : [cuts[i][0], Math.max(t, cuts[i][0] + 0.5)]);
      else if (kind === "audio") onAudio(Math.min(Math.max(0, t - grab), duration - 0.5));
      else if (kind === "blur") {
        const [a, b] = blurs[i];
        const from = Math.min(Math.max(0, t - grab), duration - (b - a));
        onBlur(i, edge === "start" ? [Math.min(t, b - 0.5), b] : edge === "end" ? [a, Math.max(t, a + 0.5)] : [from, from + b - a]);
      }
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
      {audio && (
        <div onPointerDown={start} className="relative mt-1 h-7 cursor-pointer touch-none rounded bg-hover select-none">
          <span
            data-drag="audio"
            className="absolute inset-y-0 flex cursor-grab items-center gap-1 overflow-hidden rounded bg-[#5e35b1] px-2 text-xs font-medium whitespace-nowrap text-white"
            style={{ left: x(audio.start), width: Math.max(4, x(Math.min(duration, audio.start + audio.length)) - x(audio.start)) }}
          >
            <Icon name="music" size={16} className="pointer-events-none shrink-0" />
            <span className="pointer-events-none truncate">{audio.title}</span>
          </span>
        </div>
      )}
      {blurs.map(([a, b], i) => (
        <div key={i} onPointerDown={start} className="relative mt-1 h-7 cursor-pointer touch-none rounded bg-hover select-none">
          <span
            data-drag={`blur:${i}:move`}
            className="absolute inset-y-0 flex cursor-grab items-center overflow-hidden rounded bg-[#00897b] px-3 text-xs font-medium whitespace-nowrap text-white"
            style={{ left: x(a), width: Math.max(8, x(b) - x(a)) }}
          >
            <span data-drag={`blur:${i}:start`} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize" />
            {x(b) - x(a) > 56 && <span className="pointer-events-none truncate">Blur {i + 1}</span>}
            <span data-drag={`blur:${i}:end`} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize" />
          </span>
        </div>
      ))}
    </div>
  );
}

export default function VideoEditor({ video, initial, tracks, children }: { video: Video; initial: EditState; tracks: EditorTrack[]; children?: React.ReactNode }) {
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
  const [audio, setAudio] = useState<{ track: EditorTrack; start: number; mix: number } | null>(null);
  const [picking, setPicking] = useState(false);
  const sound = useRef<HTMLAudioElement>(null);
  const [blurs, setBlurs] = useState<Blur[]>([]);
  const [ratio, setRatio] = useState(16 / 9);
  const frame = useRef<HTMLDivElement>(null);
  const removed = useMemo(
    () => [...(trim[0] > 0 ? [[0, trim[0]] as Range] : []), ...cuts, ...(trim[1] < duration ? [[trim[1], duration] as Range] : [])].sort((a, b) => a[0] - b[0]),
    [trim, cuts, duration],
  );
  const dirty = removed.some(([a, b]) => b - a > 0.05) || Boolean(audio) || blurs.length > 0;
  const frameStyle = ratio >= 16 / 9 ? { left: 0, width: "100%", top: `${(100 - (100 * 16) / 9 / ratio) / 2}%`, height: `${(100 * 16) / 9 / ratio}%` } : { top: 0, height: "100%", left: `${(100 - (100 * ratio * 9) / 16) / 2}%`, width: `${(100 * ratio * 9) / 16}%` };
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
    syncSound();
  };
  const syncSound = () => {
    const v = ref.current;
    const a = sound.current;
    if (!v) return;
    v.volume = audio ? Math.min(1, 2 * (1 - audio.mix)) : 1;
    if (!a || !audio) return;
    a.volume = Math.min(1, 2 * audio.mix);
    const offset = v.currentTime - audio.start;
    if (v.paused || offset < 0 || offset >= audio.track.duration) {
      if (!a.paused) a.pause();
      return;
    }
    if (Math.abs(a.currentTime - offset) > 0.3) a.currentTime = offset;
    if (a.paused) a.play().catch(() => {});
  };
  const reset = () => {
    setTrim([0, duration]);
    setCuts([]);
    setTrimming(false);
    setAudio(null);
    setBlurs([]);
  };
  const addBlur = () => {
    const from = Math.min(time, Math.max(0, duration - 1));
    setBlurs([...blurs, { box: [0.35, 0.35, 0.3, 0.3], start: from, end: Math.min(duration, from + 5) }]);
  };
  const onBoxDown = (e: React.PointerEvent) => {
    const el = e.target as HTMLElement;
    const i = Number(el.dataset.box);
    if (!el.dataset.box || !frame.current) return;
    e.preventDefault();
    const rect = frame.current.getBoundingClientRect();
    const [x0, y0, w0, h0] = blurs[i].box;
    const [sx, sy] = [e.clientX, e.clientY];
    const resize = el.dataset.kind === "resize";
    const onMove = (ev: PointerEvent) => {
      const [dx, dy] = [(ev.clientX - sx) / rect.width, (ev.clientY - sy) / rect.height];
      const box: Blur["box"] = resize
        ? [x0, y0, Math.min(1 - x0, Math.max(0.03, w0 + dx)), Math.min(1 - y0, Math.max(0.03, h0 + dy))]
        : [Math.min(1 - w0, Math.max(0, x0 + dx)), Math.min(1 - h0, Math.max(0, y0 + dy)), w0, h0];
      setBlurs((list) => list.map((b, j) => (j === i ? { ...b, box } : b)));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast("Copied to clipboard"));
  const save = async () => {
    setSaving(true);
    const res = await saveVideoEdit(video.id, trim, cuts, audio && { track: audio.track.id, start: audio.start, mix: audio.mix }, blurs);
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
            onLoadedMetadata={(e) => e.currentTarget.videoWidth && setRatio(e.currentTarget.videoWidth / e.currentTarget.videoHeight)}
            onPlay={() => {
              setPlaying(true);
              syncSound();
            }}
            onPause={() => {
              setPlaying(false);
              syncSound();
            }}
            className="absolute inset-0 size-full object-contain"
          />
          <div ref={frame} onPointerDown={onBoxDown} className="pointer-events-none absolute" style={frameStyle}>
            {blurs.map((b, i) =>
              time >= b.start && time < b.end ? (
                <div
                  key={i}
                  data-box={i}
                  className="pointer-events-auto absolute cursor-move touch-none border-2 border-dashed border-white/80 backdrop-blur-xl"
                  style={{ left: `${b.box[0] * 100}%`, top: `${b.box[1] * 100}%`, width: `${b.box[2] * 100}%`, height: `${b.box[3] * 100}%` }}
                >
                  <span data-box={i} data-kind="resize" className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-full bg-white" />
                </div>
              ) : null,
            )}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <PlayButton videoRef={ref} playing={playing} />
          <span className="text-sm tabular-nums">
            {clock(time)} / {clock(duration)}
          </span>
          {length < duration - 0.05 && <span className="ml-auto text-[13px] text-muted">New length: {clock(length)}</span>}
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
            <>
              <button disabled={locked} onClick={() => setTrimming(true)} className={button}>
                <Icon name="clip" size={20} />
                Trim &amp; cut
              </button>
              <button disabled={locked} onClick={() => setPicking(true)} className={button}>
                <Icon name="music" size={20} />
                Audio
              </button>
              <button disabled={locked || blurs.length >= 10} onClick={addBlur} className={button}>
                <Icon name="image" size={20} />
                Blur
              </button>
            </>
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
          audio={audio && { start: audio.start, length: audio.track.duration, title: audio.track.title }}
          onAudio={(start) => audio && setAudio({ ...audio, start })}
          blurs={blurs.map((b): Range => [b.start, b.end])}
          onBlur={(i, [start, end]) => setBlurs(blurs.map((b, j) => (j === i ? { ...b, start, end } : b)))}
        />
        {blurs.map((b, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-studio-border px-4 py-2 text-sm">
            <Icon name="image" className="text-muted" />
            <span className="flex-1">
              Blur {i + 1}
              <span className="ml-3 text-muted tabular-nums">
                {clock(b.start)} – {clock(b.end)}
              </span>
            </span>
            <button aria-label={`Remove blur ${i + 1}`} onClick={() => setBlurs(blurs.filter((_, j) => j !== i))} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="trash" className="text-muted" />
            </button>
          </div>
        ))}
        {audio && (
          <div className="flex flex-wrap items-center gap-4 border-t border-studio-border px-4 py-3 text-sm">
            <Icon name="music" className="text-muted" />
            <span className="min-w-0 flex-1 truncate">{audio.track.title}</span>
            <label className="flex items-center gap-2">
              <span className="text-muted">Mix level</span>
              <span className="text-xs text-muted">Video</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.mix * 100)}
                onChange={(e) => setAudio({ ...audio, mix: Number(e.target.value) / 100 })}
                className="w-40 accent-[#065fd4]"
              />
              <span className="text-xs text-muted">Music</span>
            </label>
            <button aria-label="Remove track" onClick={() => setAudio(null)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="trash" className="text-muted" />
            </button>
          </div>
        )}
        {audio?.track.attribution && (
          <div className="border-t border-studio-border px-4 py-3 text-[13px]">
            <p className="font-medium">This track requires attribution</p>
            <p className="mt-1 text-muted">Copy and paste this into your video&apos;s description:</p>
            <p className="mt-2 rounded bg-hover p-2 text-xs whitespace-pre-line">{audio.track.attribution}</p>
            <button onClick={() => copy(audio.track.attribution!)} className="mt-2 h-8 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
              Copy
            </button>
          </div>
        )}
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
      {children && <div className="mt-6 grid gap-3 sm:grid-cols-2">{children}</div>}
      <audio ref={sound} src={audio?.track.url} preload="auto" />
      {picking && (
        <AudioPicker
          tracks={tracks}
          onClose={() => setPicking(false)}
          onAdd={(track) => {
            setAudio({ track, start: Math.min(time, Math.max(0, duration - 1)), mix: 0.5 });
            setPicking(false);
          }}
        />
      )}
      {reverting && (
        <Confirm title="Revert to original?" action="Revert" onConfirm={revert} onClose={() => setReverting(false)}>
          <p>This undoes every change you saved in the editor. Your video will be processed again and stays available in its current form until that&apos;s done.</p>
        </Confirm>
      )}
    </div>
  );
}
