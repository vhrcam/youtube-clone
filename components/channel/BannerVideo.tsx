"use client";

import { useEffect, useRef, useState } from "react";
import { useHls } from "@/components/studio/EditorParts";
import type { BannerClip } from "@/lib/bannerTypes";

export default function BannerVideo({ id, start, end }: BannerClip) {
  const ref = useRef<HTMLVideoElement>(null);
  const [shown, setShown] = useState(false);
  useHls(ref, `/stream/${id}/master.m3u8`, start);

  useEffect(() => {
    const video = ref.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const loop = () => {
      if (video.readyState && (video.ended || video.currentTime >= end || video.currentTime < start - 0.5)) video.currentTime = start;
      if (video.paused && !still) video.play().catch(() => {});
      frame = requestAnimationFrame(loop);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) loop();
      else video.pause();
    });
    observer.observe(video);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [start, end]);

  return (
    <video
      ref={ref}
      muted
      playsInline
      aria-hidden
      onSeeked={() => setShown(true)}
      onPlaying={() => setShown(true)}
      className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${shown ? "" : "opacity-0"}`}
    />
  );
}
