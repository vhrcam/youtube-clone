"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { useEscape } from "@/components/useEscape";

export const openShortcuts = () => window.dispatchEvent(new CustomEvent("yt:shortcuts"));

const GROUPS: [string, [string, string][]][] = [
  [
    "Playback",
    [
      ["Toggle play/pause", "k"],
      ["Rewind 10 seconds", "j"],
      ["Fast forward 10 seconds", "l"],
      ["Previous video", "P (SHIFT+p)"],
      ["Next video", "N (SHIFT+n)"],
      ["Previous frame (while paused)", ","],
      ["Next frame (while paused)", "."],
      ["Decrease playback rate", "< (SHIFT+,)"],
      ["Increase playback rate", "> (SHIFT+.)"],
      ["Seek to specific point in the video (7 advances to 70% of duration)", "0..9"],
      ["Seek to previous chapter", "MOD + ←"],
      ["Seek to next chapter", "MOD + →"],
    ],
  ],
  [
    "General",
    [
      ["Toggle full screen", "f"],
      ["Toggle theater mode", "t"],
      ["Toggle miniplayer", "i"],
      ["Close miniplayer or current dialog", "ESCAPE"],
      ["Toggle mute", "m"],
    ],
  ],
  [
    "Subtitles and closed captions",
    [
      ["If the video supports captions, toggle captions ON/OFF", "c"],
      ["Rotate through different text opacity levels", "o"],
      ["Rotate through different window opacity levels", "w"],
      ["Rotate through font sizes (increasing)", "+"],
      ["Rotate through font sizes (decreasing)", "-"],
    ],
  ],
];

export default function ShortcutsDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "?") setOpen(true);
    };
    window.addEventListener("yt:shortcuts", show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("yt:shortcuts", show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEscape(() => setOpen(false), open);

  if (!open) return null;
  const mod = /Mac/.test(navigator.platform) ? "OPTION" : "CONTROL";
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={() => setOpen(false)}>
      <div role="dialog" aria-label="Keyboard shortcuts" className="max-h-[calc(100vh-48px)] w-[600px] max-w-full overflow-y-auto rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-center justify-between bg-menu px-6 pt-4 pb-2">
          <h2 className="text-xl font-bold">Keyboard shortcuts</h2>
          <button aria-label="Close" onClick={() => setOpen(false)} className="-mr-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="px-6 pb-6">
          {GROUPS.map(([title, rows]) => (
            <section key={title} className="mt-4">
              <h3 className="mb-2 text-base font-medium">{title}</h3>
              {rows.map(([label, key]) => (
                <div key={label} className="flex justify-between gap-6 py-1.5 text-sm">
                  <span>{label}</span>
                  <span className="shrink-0 font-medium">{key.replace("MOD", mod)}</span>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
