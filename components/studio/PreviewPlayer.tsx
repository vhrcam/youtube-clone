"use client";

import type Hls from "hls.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useDismiss } from "@/components/Menu";
import { finishAtGap } from "@/components/player/hls";
import { FullscreenExitIcon, FullscreenIcon, SettingsIcon, VolumeHighIcon, VolumeMutedIcon } from "@/components/player/icons";
import { formatDuration } from "@/lib/format";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const speedName = (s: number) => (s === 1 ? "Normal" : String(s));
const button = "flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-white/15";

export default function PreviewPlayer({ src, poster, duration }: { src: string; poster: string; duration: number }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hls = useRef<Hls | null>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [full, setFull] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [levels, setLevels] = useState<number[]>([]);
  const [level, setLevel] = useState(-1);
  const [menu, setMenu] = useState<"main" | "speed" | "quality" | null>(null);
  const close = useCallback(() => setMenu(null), []);
  const menuRef = useDismiss<HTMLDivElement>(menu != null, close);

  useEffect(() => {
    const el = video.current;
    if (!started || !el) return;
    let gone = false;
    import("hls.js").then(({ default: H }) => {
      if (gone) return;
      if (H.isSupported()) {
        const player = new H({ maxBufferLength: 20 });
        finishAtGap(H, player, el);
        player.on(H.Events.MANIFEST_PARSED, () => setLevels(player.levels.map((l) => Math.min(l.width, l.height))));
        player.loadSource(src);
        player.attachMedia(el);
        hls.current = player;
      } else el.src = src;
      el.play().catch(() => {});
    });
    return () => {
      gone = true;
      hls.current?.destroy();
      hls.current = null;
    };
  }, [started, src]);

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
  const seek = (t: number) => {
    setTime(t);
    if (started && video.current) video.current.currentTime = t;
    else setStarted(true);
  };
  const rows = {
    speed: SPEEDS.map((s) => ({ key: s, text: speedName(s), on: s === speed })),
    quality: [...levels.map((l, i) => ({ key: i, text: `${l}p`, on: i === level })).reverse(), { key: -1, text: "Auto", on: level === -1 }],
  };
  const pick = (key: number) => {
    if (menu === "speed") {
      setSpeed(key);
      if (video.current) video.current.playbackRate = key;
    } else {
      setLevel(key);
      if (hls.current) hls.current.currentLevel = key;
    }
    close();
  };
  const item = "flex h-9 w-full items-center gap-3 px-3 text-left hover:bg-white/15";

  return (
    <div ref={box} className="group relative aspect-video w-full bg-black text-white">
      <video
        ref={video}
        poster={poster}
        playsInline
        muted={muted}
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (time) e.currentTarget.currentTime = time;
          e.currentTarget.playbackRate = speed;
        }}
        className="size-full object-contain"
      />
      <div className={`absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-3 pt-8 text-sm transition-opacity ${playing && !menu ? "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" : ""}`}>
        <div className="relative h-1 bg-white/30">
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
          <div ref={menuRef}>
            <button type="button" onClick={() => setMenu(menu ? null : "main")} aria-label="Settings" className={button}>
              <SettingsIcon className="size-6" />
            </button>
            {menu && (
              <div role="menu" className="absolute right-3 bottom-12 max-h-[140px] w-[200px] overflow-y-auto rounded-lg bg-[rgb(28,28,28,0.95)] py-1.5 text-[13px]">
                {menu === "main" ? (
                  <>
                    <button type="button" role="menuitem" onClick={() => setMenu("speed")} className={item}>
                      <span className="flex-1">Playback speed</span>
                      {speedName(speed)}
                    </button>
                    {levels.length > 0 && (
                      <button type="button" role="menuitem" onClick={() => setMenu("quality")} className={item}>
                        <span className="flex-1">Quality</span>
                        {level === -1 ? "Auto" : `${levels[level]}p`}
                      </button>
                    )}
                  </>
                ) : (
                  rows[menu].map((r) => (
                    <button key={r.key} type="button" role="menuitemradio" aria-checked={r.on} onClick={() => pick(r.key)} className={item}>
                      <span className="size-4">{r.on && <Icon name="check" size={16} />}</span>
                      {r.text}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <button type="button" onClick={() => (full ? document.exitFullscreen() : box.current?.requestFullscreen())} aria-label={full ? "Exit full screen" : "Full screen"} className={button}>
            {full ? <FullscreenExitIcon className="size-6" /> : <FullscreenIcon className="size-6" />}
          </button>
        </div>
      </div>
    </div>
  );
}
