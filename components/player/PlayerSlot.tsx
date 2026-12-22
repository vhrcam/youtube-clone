"use client";

import { useLayoutEffect, useRef } from "react";
import { attach, detach, type PlayerVideo } from "./store";

export default function PlayerSlot({ video, className }: { video: PlayerVideo; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(video);

  useLayoutEffect(() => {
    latest.current = video;
  });

  useLayoutEffect(() => {
    const slot = ref.current!;
    attach(slot, latest.current);
    return () => detach(slot);
  }, [video.id, video.live, video.hls]);

  return <div ref={ref} className={className} />;
}
