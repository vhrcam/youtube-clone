"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { adStore } from "@/components/player/ads";
import { currentMedia, playerStore } from "@/components/player/store";

const W = 48;
const H = 27;

export default function Ambient() {
  const on = useSyncExternalStore(playerStore.subscribe, () => playerStore.get().ambient, () => true);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!on) return;
    const el = box.current!;
    const slot = el.parentElement!.querySelector<HTMLElement>(".w-slot");
    if (!slot) return;
    const place = () => {
      const parent = el.parentElement!.getBoundingClientRect();
      const r = slot.getBoundingClientRect();
      const w = Math.min(r.width, (r.height * 16) / 9);
      const h = (w * 9) / 16;
      Object.assign(el.style, { left: `${r.left - parent.left + (r.width - w) / 2}px`, top: `${r.top - parent.top + (r.height - h) / 2}px`, width: `${w}px`, height: `${h}px` });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(slot);
    const ctx = canvas.current!.getContext("2d")!;
    let frame = 0;
    let last = 0;
    let shown = { el: null as HTMLVideoElement | null, src: "", time: -1 };
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      if (t - last < 100) return;
      last = t;
      const v = currentMedia();
      if (!v || !slot.contains(v) || v.readyState < 2 || adStore.get().held || !document.documentElement.classList.contains("dark")) return;
      const fresh = v !== shown.el || v.currentSrc !== shown.src;
      if (!fresh && v.paused && v.currentTime === shown.time) return;
      shown = { el: v, src: v.currentSrc, time: v.currentTime };
      ctx.globalAlpha = fresh ? 1 : 0.12;
      ctx.drawImage(v, 0, 0, W, H);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [on]);

  if (!on) return null;
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute -z-10 hidden dark:block">
      <canvas
        ref={canvas}
        width={W}
        height={H}
        className="absolute inset-0 size-full scale-x-150 scale-y-200 opacity-40 blur-[32px] [mask-image:radial-gradient(closest-side,#000_45%,transparent)]"
      />
    </div>
  );
}
