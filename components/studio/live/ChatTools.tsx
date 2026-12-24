"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { liveAction } from "@/components/live/Banners";
import type { LiveChatSettings } from "@/components/live/useLiveViewer";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { SLOW } from "./StreamDialog";

export default function ChatTools({ id, mode, members }: { id: string; mode: LiveChatSettings; members: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const save = (patch: Partial<LiveChatSettings>) => void liveAction(id, "settings", { ...mode, ...patch });
  const switches: [label: string, key: "subscribersOnly" | "membersOnly" | "reactions", on: boolean][] = [
    ["Subscribers-only chat", "subscribersOnly", mode.subscribersOnly],
    ["Members-only chat", "membersOnly", Boolean(mode.membersOnly)],
    ["Reactions", "reactions", mode.reactions !== false],
  ];
  return (
    <div ref={ref} className="relative flex justify-end">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-9 items-center gap-2 rounded-sm px-3 text-[13px] font-medium hover:bg-hover">
        <Icon name="settings" size={20} />
        Chat settings
      </button>
      {open && (
        <MenuPanel className="top-10 right-0 w-64">
          <div className="space-y-3 px-4 py-2 text-[13px]">
            <label className="block">
              Slow mode
              <select value={mode.slow} onChange={(e) => save({ slow: Number(e.target.value) })} className="mt-1 block h-9 w-full rounded border border-studio-border bg-studio-card px-2">
                {SLOW.map(([n, label]) => (
                  <option key={n} value={n}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {switches
              .filter(([, key]) => key !== "membersOnly" || members)
              .map(([label, key, on]) => (
                <label key={key} className="flex cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={on} onChange={(e) => save({ [key]: e.target.checked })} className="size-4 accent-blue" />
                  {label}
                </label>
              ))}
          </div>
        </MenuPanel>
      )}
    </div>
  );
}
