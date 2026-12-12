"use client";

import { useRef } from "react";

type Props = { value: number; onChange: (value: number) => void; label: string; className?: string };

export default function Slider({ value, onChange, label, className = "" }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  const move = (x: number) => {
    const r = ref.current!.getBoundingClientRect();
    onChange(Math.min(1, Math.max(0, (x - r.left - 6) / (r.width - 12))));
  };

  return (
    <div
      ref={ref}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      tabIndex={0}
      className={`relative h-full cursor-pointer touch-none outline-none ${className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX);
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        e.stopPropagation();
        onChange(Math.min(1, Math.max(0, value + (e.key === "ArrowLeft" ? -0.05 : 0.05))));
      }}
    >
      <div className="absolute inset-x-1.5 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/20">
        <div className="h-full rounded-full bg-white" style={{ width: `${value * 100}%` }} />
      </div>
      <div
        className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full bg-white"
        style={{ left: `calc(${value} * (100% - 12px))` }}
      />
    </div>
  );
}
