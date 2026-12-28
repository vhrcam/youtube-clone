"use client";

import { createContext, type ReactNode, type RefObject, useCallback, useContext, useEffect } from "react";
import { createPortal } from "react-dom";
import type { EditorVideo } from "@/lib/editorData";
import { primary, secondary } from "../styles";
import { FPS, frameClock } from "./clock";

type SlotName = "actions" | "panel" | "stage" | "controls" | "steps" | "lanes" | "cover";
export type Slots = Partial<Record<SlotName, HTMLElement | null>>;

type Shared = {
  video: EditorVideo;
  player: RefObject<HTMLVideoElement | null>;
  playing: boolean;
  from: number;
  scale: number;
  seek: (t: number) => void;
  setVolume: (level: number) => void;
  slots: Slots;
  place: (name: SlotName, el: HTMLElement | null) => void;
};

export const EditorContext = createContext<Shared | null>(null);
export const TimeContext = createContext(0);
export const useEditor = () => useContext(EditorContext)!;
export const useTime = () => useContext(TimeContext);

export function useClock() {
  const seconds = useEditor().video.duration < 60;
  return { seconds, clock: (t: number) => frameClock(t, seconds) };
}

export function Outlet({ name, className, style, children }: { name: SlotName; className?: string; style?: React.CSSProperties; children?: ReactNode }) {
  const { place } = useEditor();
  const ref = useCallback((el: HTMLElement | null) => place(name, el), [place, name]);
  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}

export function Slot({ name, children }: { name: SlotName; children: ReactNode }) {
  const node = useEditor().slots[name];
  return node && createPortal(children, node);
}

export function Actions({ ready, saving = false, back = "Discard changes", onBack, onSave }: { ready: boolean; saving?: boolean; back?: string; onBack: () => void; onSave: () => void }) {
  useEffect(() => {
    if (!ready) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [ready]);
  return (
    <Slot name="actions">
      <button type="button" onClick={onBack} className={secondary}>
        {back}
      </button>
      <button type="button" disabled={!ready || saving} onClick={onSave} className={primary}>
        Save
      </button>
    </Slot>
  );
}

export function Panel({ top, bottom, children }: { top: ReactNode; bottom?: ReactNode; children: ReactNode }) {
  return (
    <Slot name="panel">
      <div className="flex h-[58px] shrink-0 items-center justify-between gap-2 px-5">{top}</div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {bottom}
    </Slot>
  );
}

export function pull(e: React.PointerEvent, onMove: (dx: number, dy: number) => void) {
  if (e.button) return;
  e.preventDefault();
  e.stopPropagation();
  const { clientX, clientY } = e;
  const move = (ev: PointerEvent) => onMove(ev.clientX - clientX, ev.clientY - clientY);
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

export function Handle({
  label,
  value,
  min,
  max,
  onChange,
  onPick,
  className,
  style,
  children,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange?: (t: number, tag: string) => void;
  onPick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  children?: ReactNode;
}) {
  const { scale } = useEditor();
  const { clock } = useClock();
  const to = (t: number, tag: string) => onChange?.(Math.min(max, Math.max(min, t)), tag);
  return (
    <span
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={clock(value)}
      onFocus={onPick}
      onPointerDown={(e) => {
        const tag = String(e.timeStamp);
        onPick?.();
        pull(e, (dx) => to(value + dx / scale, tag));
      }}
      onKeyDown={(e) => {
        const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (!by) return;
        e.preventDefault();
        to(value + (by * (e.shiftKey ? FPS : 1)) / FPS, label);
      }}
      className={`touch-none outline-offset-2 outline-blue focus-visible:outline-2 ${className}`}
      style={style}
    >
      {children}
    </span>
  );
}
