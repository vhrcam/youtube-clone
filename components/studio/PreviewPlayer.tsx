"use client";

import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { FullscreenExitIcon, FullscreenIcon, VolumeHighIcon, VolumeMutedIcon } from "@/components/player/icons";
import type { Range } from "@/lib/editTypes";
import { formatDuration } from "@/lib/format";
import { useHls } from "./EditorParts";
import PlaybackMenu from "./PlaybackMenu";

const button = "flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-white/15";

export type Preview = { seek: (t: number) => void };

export default function PreviewPlayer({ src, poster, duration, mark, onTime, ref }: { src: string; poster: string; duration: number; mark?: Range; onTime?: (t: number) => void; ref?: Ref<Preview> }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [full, setFull] = useState(false);
  const quality = useHls(video, started ? src : null, time);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!started) setStarted(true);
    else if (el?.paused) el.play().catch(() => {});
    else el?.pause();
  };
  const move = (t: number) => {
    setTime(t);
    onTime?.(t);
  };
  const seek = (t: number) => {
    move(t);
    if (started && video.current) video.current.currentTime = t;
    else setStarted(true);
  };
  useImperativeHandle(ref, () => ({ seek }));

  return (
    <div ref={box} className="group relative aspect-video w-full bg-black text-white">
      <video
        ref={video}
        poster={poster}
        playsInline
        autoPlay
        muted={muted}
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => move(e.currentTarget.currentTime)}
        className="size-full object-contain"
      />
      <div className={`absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-3 pt-8 text-sm transition-opacity has-[[role=menu]]:opacity-100 ${playing ? "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" : ""}`}>
        <div className="relative h-1 bg-white/30">
          {mark && <span className="absolute -inset-y-0.5 rounded-sm border border-white" style={{ left: `${(mark[0] / duration) * 100}%`, width: `${((mark[1] - mark[0]) / duration) * 100}%` }} />}
          <span className="absolute inset-y-0 left-0 bg-[#f03]" style={{ width: `${duration ? Math.min(100, (time / duration) * 100) : 0}%` }} />
          <input type="range" min={0} max={duration} step={0.1} value={Math.min(time, duration)} onChange={(e) => seek(Number(e.target.value))} aria-label="Seek" className="absolute -inset-y-1.5 left-0 w-full cursor-pointer opacity-0" />
        </div>
        <div className="-mx-1.5 flex h-[42px] items-center">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={button}>
            <Icon name={playing ? "pause" : "playSmall"} />
          </button>
          <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"} className={button}>
            {muted ? <VolumeMutedIcon className="size-6" /> : <VolumeHighIcon className="size-6" />}
          </button>
          <span className="ml-1 flex-1 tabular-nums">
            {formatDuration(Math.floor(time))} / {formatDuration(duration)}
          </span>
          <PlaybackMenu video={video} {...quality} className={button} />
          <button type="button" onClick={() => (full ? document.exitFullscreen() : box.current?.requestFullscreen())} aria-label={full ? "Exit full screen" : "Full screen"} className={button}>
            {full ? <FullscreenExitIcon className="size-6" /> : <FullscreenIcon className="size-6" />}
          </button>
        </div>
      </div>
    </div>
  );
}
