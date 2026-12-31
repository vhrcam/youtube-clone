"use client";

import { useRef } from "react";
import { useHls } from "@/components/studio/EditorParts";

export default function IntroVideo({ id, poster }: { id: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useHls(ref, `/stream/${id}/master.m3u8`);
  return <video ref={ref} controls playsInline poster={poster} aria-label="Intro video" className="aspect-video w-full border-b border-divider bg-black" />;
}
