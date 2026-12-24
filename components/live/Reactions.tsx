"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { REACTIONS } from "@/lib/reactionTypes";
import { useLiveEvents } from "./useLiveEvents";

const MOST = 24;

export default function Reactions({ videoId, canSend }: { videoId: string; canSend: boolean }) {
  const [open, setOpen] = useState(false);
  const sky = useRef<HTMLDivElement>(null);
  const waiting = useRef<number[]>([]);
  const mine = useRef<number[]>([]);
  const timer = useRef(0);

  const float = useCallback((kind: number, delay = 0) => {
    const box = sky.current;
    if (!box || box.childElementCount >= MOST || document.hidden) return;
    const el = document.createElement("span");
    el.textContent = REACTIONS[kind].emoji;
    el.className = "absolute right-2 bottom-0 text-2xl leading-8";
    box.append(el);
    const drift = Math.random() * 48 - 24;
    const rise = 160 + Math.random() * 100;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.animate(
      still
        ? [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }]
        : [
            { transform: "translate(0, 0) scale(0.4)", opacity: 0 },
            { transform: `translate(${-drift / 2}px, ${-rise * 0.25}px) scale(1.15)`, opacity: 1, offset: 0.2 },
            { transform: `translate(${drift}px, ${-rise * 0.7}px) scale(1)`, opacity: 1, offset: 0.7 },
            { transform: `translate(${drift / 2}px, ${-rise}px) scale(0.9)`, opacity: 0 },
          ],
      { duration: 1800 + Math.random() * 700, delay, easing: "ease-out", fill: "backwards" },
    ).onfinish = () => el.remove();
  }, []);

  useLiveEvents([`live:${videoId}`], (event, data) => {
    if (event !== "reactions") return;
    (data as { counts: number[] }).counts.forEach((count, kind) => {
      const own = Math.min(count, mine.current[kind] ?? 0);
      mine.current[kind] = (mine.current[kind] ?? 0) - own;
      for (let i = 0; i < Math.min(8, count - own); i++) float(kind, Math.random() * 900);
    });
  });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const send = (kind: number) => {
    float(kind);
    waiting.current[kind] = (waiting.current[kind] ?? 0) + 1;
    mine.current[kind] = (mine.current[kind] ?? 0) + 1;
    timer.current ||= window.setTimeout(() => {
      const counts = REACTIONS.map((_, i) => waiting.current[i] ?? 0);
      waiting.current = [];
      timer.current = 0;
      void fetch(`/api/live/${videoId}/react`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ counts }) });
    }, 400);
  };

  return (
    <div className="pointer-events-none absolute right-3 bottom-3 z-10">
      <div ref={sky} aria-hidden className="absolute right-0 bottom-10 h-0 w-10" />
      {canSend && (
        <div
          role="group"
          aria-label="Reactions"
          className="pointer-events-auto flex flex-col items-center rounded-full bg-menu shadow-[0_1px_4px_rgba(0,0,0,0.3)]"
          onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
          onPointerLeave={() => setOpen(false)}
          onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
        >
          {REACTIONS.map(
            (r, kind) =>
              (open || kind === 0) && (
                <button
                  key={r.label}
                  type="button"
                  aria-label={r.label}
                  title={r.label}
                  className={`grid size-10 place-items-center rounded-full text-xl transition-transform hover:scale-125 ${kind === 0 ? "order-last" : ""}`}
                  onClick={() => send(kind)}
                >
                  {r.emoji}
                </button>
              ),
          )}
        </div>
      )}
    </div>
  );
}
