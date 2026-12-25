"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { mediaTime, type Storyboard } from "@/components/player/store";
import type { Chapter } from "@/lib/chapters";
import ChapterList from "./ChapterList";
import { MoreVertIcon } from "./icons";
import Transcript, { type Track } from "./Transcript";
import { useOtherPanels } from "./useOtherPanels";

type Tab = "chapters" | "transcript";

const TABS: [Tab, string][] = [
  ["chapters", "Chapters"],
  ["transcript", "Transcript"],
];
const OWN = ["yt:chapters", "yt:transcript"];

type Props = { video: { id: string; duration: number; storyboard: Storyboard | null }; tracks: Track[]; chapters: Chapter[] };

export default function InThisVideo({ video, tracks, chapters }: Props) {
  const [tab, setTab] = useState<Tab | null>(null);
  const [lang, setLang] = useState(() => (tracks.find((t) => !t.auto) ?? tracks[0])?.lang ?? null);
  const [time, setTime] = useState(0);
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const both = tracks.length > 0 && chapters.length > 0;
  const track = tracks.find((t) => t.lang === lang) ?? null;
  const open = tab === "chapters" ? chapters.length > 0 : tab === "transcript" && Boolean(track);
  useOtherPanels(open, OWN, () => setTab(null));

  useEffect(() => {
    const onOpen = (e: Event) => {
      setTime(mediaTime());
      setTab(e.type === "yt:chapters" ? "chapters" : "transcript");
    };
    for (const name of OWN) window.addEventListener(name, onOpen);
    return () => {
      for (const name of OWN) window.removeEventListener(name, onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setTime(mediaTime()), 250);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) return null;

  return (
    <div data-open="" className="flex h-full flex-col overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20">
      <div ref={menuRef} className={`relative flex shrink-0 items-center pr-0.5 pl-4 ${both ? "h-14" : "h-16"}`}>
        <h2 className="flex-1 text-xl leading-7 font-semibold">{both ? "In this video" : tab === "chapters" ? "Chapters" : "Transcript"}</h2>
        {tab === "transcript" && (!both || tracks.length > 1) && (
          <button aria-label="Transcript settings" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setMenu(!menu)}>
            <MoreVertIcon className="size-6" />
          </button>
        )}
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setTab(null)}>
          <Icon name="close" />
        </button>
        {menu && (
          <MenuPanel className="top-14 right-2 w-max min-w-[240px]">
            {tracks.map((t) => (
              <button
                key={t.lang}
                role="menuitemradio"
                aria-checked={t.lang === lang}
                className="flex h-10 w-full items-center gap-3 px-4 text-left text-sm hover:bg-hover"
                onClick={() => {
                  setLang(t.lang);
                  setMenu(false);
                }}
              >
                <span className="grid size-6 place-items-center">{t.lang === lang && <Icon name="check" size={20} />}</span>
                {t.label}
              </button>
            ))}
          </MenuPanel>
        )}
      </div>
      {both && (
        <div role="tablist" className="flex shrink-0 gap-2 px-3 pt-2.5 pb-2">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              role="tab"
              aria-selected={tab === value}
              className={`h-8 rounded-lg px-3 text-sm leading-8 font-medium ${tab === value ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`}
              onClick={() => {
                setMenu(false);
                setTab(value);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {tab === "chapters" ? (
        <ChapterList videoId={video.id} chapters={chapters} duration={video.duration} storyboard={video.storyboard} time={time} />
      ) : (
        track && <Transcript key={track.lang} track={track} chapters={chapters} time={time} tabbed={both} />
      )}
    </div>
  );
}
