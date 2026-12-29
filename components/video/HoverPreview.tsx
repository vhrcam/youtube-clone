"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import InlinePreview from "@/components/player/InlinePreview";
import { useInlinePlayback } from "./inlinePlayback";

export default function HoverPreview({ video, className = "", children }: { video: { id: string; duration: number; live?: string | null; membersOnly?: boolean; paid?: boolean; kids?: boolean }; className?: string; children: React.ReactNode }) {
  const enabled = useInlinePlayback();
  const router = useRouter();
  const [playing, setPlaying] = useState(false);
  const timer = useRef(0);
  const time = useRef(0);
  if (video.kids) {
    return (
      <div className={`group/kids relative ${className}`}>
        {children}
        <span title="Playback unavailable" className="absolute top-1 left-2 text-white opacity-0 group-hover/kids:opacity-100">
          <Icon name="playOff" size={20} />
        </span>
      </div>
    );
  }
  if (!enabled || video.live === "live" || video.membersOnly || video.paid) return children;
  return (
    <div
      className={`relative ${className}`}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setPlaying(true), 1000);
      }}
      onPointerLeave={() => {
        window.clearTimeout(timer.current);
        setPlaying(false);
        time.current = 0;
      }}
      onClick={(e) => {
        if (!playing || time.current < 1) return;
        e.preventDefault();
        router.push(`/watch?v=${video.id}&t=${Math.floor(time.current)}s`);
      }}
    >
      {children}
      {playing && (
        <InlinePreview
          video={{ id: video.id, hls: `/stream/${video.id}/master.m3u8`, duration: video.duration }}
          onTime={(t) => {
            time.current = t;
          }}
        />
      )}
    </div>
  );
}
