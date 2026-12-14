"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { saveSetting } from "@/lib/actions/settings";
import type { Setting } from "@/lib/settings";

export default function SettingControl({ name, initial, label, text, kind = "switch" }: { name: Setting; initial: boolean; label: string; text?: string; kind?: "switch" | "checkbox" }) {
  const [on, setOn] = useState(initial);
  const change = async () => {
    const next = !on;
    setOn(next);
    await saveSetting(name, next);
    toast("Preference saved");
  };
  return (
    <label className="flex cursor-pointer items-start gap-4 py-3">
      {kind === "switch" ? (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={label}
          onClick={change}
          className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-blue" : "bg-chip-hover"}`}
        >
          <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
        </button>
      ) : (
        <input type="checkbox" checked={on} onChange={change} className="mt-0.5 size-[18px] shrink-0 accent-blue" />
      )}
      <span>
        <span className="block text-sm">{label}</span>
        {text && <span className="mt-0.5 block text-xs text-muted">{text}</span>}
      </span>
    </label>
  );
}
