"use client";

import type HlsType from "hls.js";
import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import { finishAtGap } from "./hls";
import { VolumeHighIcon, VolumeMutedIcon } from "./icons";

let muted = true;

export default function InlinePreview({ video, onTime }: { video: { id: string; hls: string; duration: number }; onTime?: (seconds: number) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [ready, setReady] = useState(false);
  const [quiet, setQuiet] = useState(muted);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let hls: HlsType | null = null;
    let cancelled = false;
    el.muted = muted;
    if (el.canPlayType("application/vnd.apple.mpegurl")) el.src = video.hls;
    else
      import("hls.js").then(({ default: Hls }) => {
        if (cancelled || !Hls.isSupported()) return;
        hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 10 });
        finishAtGap(Hls, hls, el);
        hls.loadSource(video.hls);
        hls.attachMedia(el);
      });
    el.play().catch(() => {});
    return () => {
      cancelled = true;
      hls?.destroy();
      el.removeAttribute("src");
      el.load();
    };
  }, [video.hls]);

  const remaining = Math.max(0, (video.duration || 0) - time);
  return (
    <div className="absolute inset-0 bg-black">
      <video
        ref={ref}
        playsInline
        autoPlay
        muted={quiet}
        onPlaying={() => setReady(true)}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setTime(t);
          onTime?.(t);
        }}
        className={`size-full object-cover transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-0"}`}
      />
      <button
        aria-label={quiet ? "Unmute" : "Mute"}
        title={quiet ? "Unmute" : "Mute"}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          muted = !quiet;
          setQuiet(muted);
          if (ref.current) ref.current.muted = muted;
        }}
        className="absolute top-2 right-2 flex size-10 items-center justify-center rounded-full text-white [background:rgba(0,0,0,0.6)] hover:[background:rgba(0,0,0,0.8)]"
      >
        {quiet ? <VolumeMutedIcon className="size-6" /> : <VolumeHighIcon className="size-6" />}
      </button>
      {video.duration > 0 && (
        <span className="absolute right-2 bottom-3 rounded px-1 text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.6)]">{formatDuration(remaining)}</span>
      )}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-[rgba(255,255,255,0.4)]">
        <div className="h-full bg-[#ff0033]" style={{ width: `${video.duration ? Math.min(100, (time / video.duration) * 100) : 0}%` }} />
      </div>
    </div>
  );
}
