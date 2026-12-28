"use client";

import { useState } from "react";
import { input } from "../styles";
import { parseFrameClock } from "./clock";
import { useClock } from "./context";

export default function ClockInput({ label, value, min = 0, max, disabled = false, onChange }: { label: string; value: number; min?: number; max: number; disabled?: boolean; onChange: (t: number) => void }) {
  const { clock, seconds } = useClock();
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? clock(value);
  const commit = () => {
    const t = draft === null ? null : parseFrameClock(draft, seconds);
    setDraft(null);
    if (t !== null) onChange(Math.min(max, Math.max(min, t)));
  };
  return (
    <input
      aria-label={label}
      value={text}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={`${input} h-[30px] shrink-0 text-center text-sm tabular-nums disabled:text-muted ${seconds ? "w-[67px]" : max >= 3600 ? "w-[98px]" : "w-[82px]"}`}
    />
  );
}
