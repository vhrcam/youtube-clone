"use client";

import { type ReactNode, type RefObject, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { FeedbackIcon } from "@/components/shorts/icons";
import { useEscape } from "@/components/useEscape";
import type { EditorVideo } from "@/lib/editorData";
import { endScreenStart } from "@/lib/endscreenLayout";
import { useHls } from "../EditorParts";
import PlaybackMenu from "../PlaybackMenu";
import ClockInput from "./ClockInput";
import { EditorContext, Outlet, pull, type Slots, TimeContext, useTime } from "./context";
import { MutedIcon, PlayIcon, Skip, SpeakerIcon, ZoomInIcon, ZoomOutIcon } from "./icons";
import Timeline, { HEAD, PAD } from "./Timeline";
import { UndoRedo } from "./useHistory";

const ZOOMS = [1, 2, 4, 8, 16];
const round = "grid size-10 shrink-0 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted";
export const overlay = "grid size-10 place-items-center rounded-full text-white hover:bg-white/20";

function TimeProvider({ player, children }: { player: RefObject<HTMLVideoElement | null>; children: ReactNode }) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const video = player.current!;
    let frame = 0;
    const read = () => setTime(video.currentTime);
    const run = () => {
      read();
      frame = requestAnimationFrame(run);
    };
    const events = { play: run, pause: () => cancelAnimationFrame(frame), seeking: read, timeupdate: read };
    for (const [name, listener] of Object.entries(events)) video.addEventListener(name, listener);
    return () => {
      cancelAnimationFrame(frame);
      for (const [name, listener] of Object.entries(events)) video.removeEventListener(name, listener);
    };
  }, [player]);
  return <TimeContext value={time}>{children}</TimeContext>;
}

function Now({ max, onChange }: { max: number; onChange: (t: number) => void }) {
  return <ClockInput label="Current time" value={useTime()} max={max} onChange={onChange} />;
}

export default function Editor({
  video,
  title,
  dialog,
  tail = false,
  sound = true,
  menu,
  panel,
  lanes,
  children,
}: {
  video: EditorVideo;
  title: string;
  dialog?: { icon: ReactNode; onClose: () => void };
  tail?: boolean;
  sound?: boolean;
  menu?: ReactNode;
  panel?: ReactNode;
  lanes?: ReactNode;
  children?: ReactNode;
}) {
  const { duration, ratio } = video;
  const start = tail ? endScreenStart(duration) : 0;
  const from = Math.max(0, start - 1);
  const player = useRef<HTMLVideoElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<Slots>({});
  const place = useCallback((name: keyof Slots, el: HTMLElement | null) => setSlots((s) => ({ ...s, [name]: el })), []);
  const [room, setRoom] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [height, setHeight] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const quality = useHls(player, video.hls, start);
  const scale = (Math.max(0, room - HEAD - 2 * PAD) * (tail ? 1 : ZOOMS[zoom])) / Math.max(1 / 30, duration - from);

  useEffect(() => {
    const el = view.current!;
    const observer = new ResizeObserver(() => setRoom(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (tail && player.current) player.current.currentTime = start;
  }, [tail, start]);

  const seek = (t: number) => {
    if (player.current) player.current.currentTime = Math.min(duration, Math.max(0, t));
  };
  const setVolume = useCallback((level: number) => {
    if (player.current) player.current.volume = level;
  }, []);
  const skip = (by: number) => seek((player.current?.currentTime ?? 0) + by);
  const toggle = () => {
    const el = player.current;
    if (el?.paused) el.play().catch(() => {});
    else el?.pause();
  };

  useEscape(() => dialog?.onClose(), Boolean(dialog));
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== " " || (e.target as HTMLElement).closest("button, input, textarea, [role=dialog] [role=dialog]")) return;
    e.preventDefault();
    toggle();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const frame = (
    <EditorContext value={{ video, player, playing, from, scale, seek, setVolume, slots, place }}>
      <TimeProvider player={player}>
        <div
          {...(dialog && { role: "dialog", "aria-modal": true, "aria-label": title })}
          className={
            dialog
              ? "flex max-h-full w-[960px] max-w-full flex-col overflow-hidden rounded-2xl bg-studio-card text-sm [--surface:var(--studio-card)]"
              : "flex flex-col text-sm [--surface:var(--studio-bg)] min-[761px]:h-[calc(100dvh-64px)] min-[761px]:min-h-[560px]"
          }
        >
          <div className={`flex shrink-0 flex-wrap items-center gap-2 border-b border-studio-border py-2 ${dialog ? "min-h-[60px] pr-6 pl-4 max-[760px]:px-2" : "min-h-16 pr-3 pl-6"}`}>
            {dialog?.icon}
            {dialog ? <h2 className="ml-2 flex-[1_1_160px] truncate text-xl font-medium">{title}</h2> : <h1 className="flex-[1_1_200px] truncate text-[32px] leading-10 font-bold">{title}</h1>}
            {dialog && (
              <button type="button" aria-label="Send feedback" onClick={openFeedback} className={round}>
                <FeedbackIcon className="size-6" />
              </button>
            )}
            <Outlet name="actions" className="ml-auto flex flex-wrap justify-end gap-2" />
            {menu}
          </div>
          <div
            ref={top}
            className={`flex max-[760px]:flex-col ${dialog ? "min-h-0 flex-[0_1_376px] max-[760px]:max-h-[56vh] max-[760px]:flex-initial max-[760px]:overflow-y-auto" : "shrink-0 min-[761px]:h-(--top)"}`}
            style={dialog ? undefined : ({ "--top": height ? `${height}px` : "clamp(240px, calc(100dvh - 440px), 520px)" } as React.CSSProperties)}
          >
            <Outlet name="panel" className="flex min-h-0 w-1/2 flex-col border-r border-studio-border max-[760px]:w-full max-[760px]:shrink-0 max-[760px]:border-r-0">
              {panel}
            </Outlet>
            <div className="grid w-1/2 place-items-center bg-chip [container-type:size] max-[760px]:order-first max-[760px]:aspect-video max-[760px]:w-full max-[760px]:shrink-0">
              <div className="relative bg-black select-none" style={{ aspectRatio: ratio, width: `min(100cqw, ${100 * ratio}cqh)` }}>
                <video ref={player} playsInline muted={muted} onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="absolute inset-0 size-full" />
                <Outlet name="stage" className="pointer-events-none absolute inset-0 isolate" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between bg-linear-to-t from-black/60 to-transparent px-1.5 pt-10 *:pointer-events-auto">
                  <div className="flex">
                    <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle} className={overlay}>
                      {playing ? <Icon name="pause" /> : <PlayIcon />}
                    </button>
                    <button type="button" aria-label="Back 10 seconds" onClick={() => skip(-10)} className={overlay}>
                      <Skip back />
                    </button>
                    <button type="button" aria-label="Forward 10 seconds" onClick={() => skip(10)} className={overlay}>
                      <Skip />
                    </button>
                    <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(!muted)} className={overlay}>
                      {muted ? <MutedIcon /> : <SpeakerIcon />}
                    </button>
                  </div>
                  <div className="flex text-white">
                    <Outlet name="controls" />
                    <PlaybackMenu video={player} {...quality} className={overlay} />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="relative flex h-[52px] shrink-0 items-center gap-2 border-t border-studio-border pr-5 pl-6">
            <Now max={duration} onChange={seek} />
            <Outlet name="steps" className="flex gap-2">
              {!children && <UndoRedo />}
            </Outlet>
            {!dialog && (
              <button
                type="button"
                aria-label="Resize"
                onPointerDown={(e) => {
                  const now = top.current!.clientHeight;
                  pull(e, (_, dy) => setHeight(Math.max(200, Math.min(window.innerHeight - 280, now + dy))));
                }}
                className="absolute top-1.5 left-1/2 grid h-5 w-10 -translate-x-1/2 cursor-row-resize touch-none content-center justify-items-center gap-1 max-[760px]:hidden"
              >
                <span className="h-0.5 w-[18px] rounded-full bg-text" />
                <span className="h-0.5 w-[18px] rounded-full bg-text" />
              </button>
            )}
            <span className="flex-1" />
            {!tail && (
              <>
                <button type="button" aria-label="Zoom out" disabled={!zoom} onClick={() => setZoom(zoom - 1)} className={round}>
                  <ZoomOutIcon />
                </button>
                <span className="relative flex w-[152px] items-center max-[760px]:hidden">
                  <span className="absolute inset-x-1.5 h-px bg-muted" />
                  <span className="absolute inset-x-1.5 flex justify-between">
                    {ZOOMS.map((z) => (
                      <span key={z} className="size-[3px] rounded-full bg-text" />
                    ))}
                  </span>
                  <span className="absolute size-3 -translate-x-1/2 rounded-full bg-text" style={{ left: `calc(6px + (100% - 12px) * ${zoom / (ZOOMS.length - 1)})` }} />
                  <input aria-label="Zoom" type="range" min={0} max={ZOOMS.length - 1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="relative h-6 w-full cursor-pointer opacity-0" />
                </span>
                <button type="button" aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} className={round}>
                  <ZoomInIcon />
                </button>
              </>
            )}
          </div>
          <Timeline view={view} dialog={Boolean(dialog)} sound={sound}>
            {lanes}
          </Timeline>
        </div>
        {children}
      </TimeProvider>
    </EditorContext>
  );
  return dialog ? createPortal(<div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim p-4">{frame}</div>, document.body) : frame;
}
