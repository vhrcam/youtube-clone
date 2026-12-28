"use client";

import type Hls from "hls.js";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { useDismiss } from "@/components/Menu";
import { SettingsIcon } from "@/components/player/icons";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const speedName = (s: number) => (s === 1 ? "Normal" : String(s));
const item = "flex h-9 w-full items-center gap-3 px-3 text-left hover:bg-white/15";

export default function PlaybackMenu({ video, player, levels, className }: { video: React.RefObject<HTMLVideoElement | null>; player: React.RefObject<Hls | null>; levels: number[]; className: string }) {
  const [menu, setMenu] = useState<"main" | "speed" | "quality" | null>(null);
  const [speed, setSpeed] = useState(1);
  const [level, setLevel] = useState(-1);
  const close = useCallback(() => setMenu(null), []);
  const ref = useDismiss<HTMLDivElement>(menu != null, close);

  const rows = {
    speed: SPEEDS.map((s) => ({ key: s, text: speedName(s), on: s === speed })),
    quality: [...levels.map((l, i) => ({ key: i, text: `${l}p`, on: i === level })).reverse(), { key: -1, text: "Auto", on: level === -1 }],
  };
  const pick = (key: number) => {
    const [el, hls] = [video.current, player.current];
    if (menu === "speed") {
      setSpeed(key);
      if (el) el.defaultPlaybackRate = el.playbackRate = key;
    } else {
      setLevel(key);
      if (hls) hls.currentLevel = key;
    }
    close();
  };

  return (
    <div ref={ref}>
      <button type="button" onClick={() => setMenu(menu ? null : "main")} aria-label="Settings" className={className}>
        <SettingsIcon className="size-6" />
      </button>
      {menu && (
        <div role="menu" className="absolute right-3 bottom-12 max-h-[140px] w-[200px] overflow-y-auto rounded-lg bg-[rgb(28,28,28,0.95)] py-1.5 text-[13px]">
          {menu === "main" ? (
            <>
              <button type="button" role="menuitem" onClick={() => setMenu("speed")} className={item}>
                <span className="flex-1">Playback speed</span>
                {speedName(speed)}
              </button>
              {levels.length > 0 && (
                <button type="button" role="menuitem" onClick={() => setMenu("quality")} className={item}>
                  <span className="flex-1">Quality</span>
                  {level === -1 ? "Auto" : `${levels[level]}p`}
                </button>
              )}
            </>
          ) : (
            rows[menu].map((r) => (
              <button key={r.key} type="button" role="menuitemradio" aria-checked={r.on} onClick={() => pick(r.key)} className={item}>
                <span className="size-4">{r.on && <Icon name="check" size={16} />}</span>
                {r.text}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
