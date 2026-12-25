"use client";

import { useState } from "react";
import { frameClock, parseFrameClock } from "./clock";

export default function ClockInput({ label, value, max, disabled = false, onChange }: { label: string; value: number; max: number; disabled?: boolean; onChange: (t: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const t = draft === null ? null : parseFrameClock(draft);
    setDraft(null);
    if (t !== null) onChange(Math.min(max, t));
  };
  return (
    <input
      aria-label={label}
      value={draft ?? frameClock(value)}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="h-8 w-[78px] shrink-0 rounded-lg border border-studio-border bg-studio-card text-center text-[13px] tabular-nums outline-none focus:border-text disabled:text-muted"
    />
  );
}
