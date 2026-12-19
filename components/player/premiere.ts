"use client";

import { useEffect, useState } from "react";
import { premiereState } from "@/components/video/premiere";

export const COUNTDOWN = 120_000;

export function usePremiereClock(at: number | null | undefined, duration: number, initial: number | (() => number), every = 1000) {
  const [now, setNow] = useState(initial);
  const phase = at == null ? null : premiereState({ premiereAt: at, duration }, now);
  const end = at == null ? 0 : at + duration * 1000;
  const running = at != null && now < end;

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, every);
    const next = Date.now() < at! ? at! : end;
    const boundary = setTimeout(tick, Math.max(0, next - Date.now()) + 20);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      clearTimeout(boundary);
    };
  }, [running, phase, at, end, every]);

  return { now, phase };
}

const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function premieresIn(ms: number) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return unit(Math.max(1, minutes), "minute");
  const hours = Math.round(ms / 3_600_000);
  if (hours < 24) return unit(hours, "hour");
  const days = Math.round(ms / 86_400_000);
  if (days < 7) return unit(days, "day");
  if (days < 30) return unit(Math.round(days / 7), "week");
  return unit(Math.max(1, Math.round(days / 30)), "month");
}

export function premiereWhen(at: number) {
  const d = new Date(at);
  const day = d.toLocaleDateString("en-US", { month: "long", day: "numeric", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
  return `${day} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}
