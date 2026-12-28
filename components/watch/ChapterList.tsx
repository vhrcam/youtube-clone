"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { LoopIcon } from "@/components/player/icons";
import { sprite } from "@/components/player/ProgressBar";
import { playerStore, seekTo, setRepeat, type Storyboard } from "@/components/player/store";
import { type Chapter, chapterAt } from "@/lib/chapters";
import { formatDuration } from "@/lib/format";
import { openShare } from "./events";
import { ShareIcon } from "./icons";

type Props = { videoId: string; chapters: Chapter[]; duration: number; storyboard: Storyboard | null; time: number };

const round = "grid size-10 place-items-center rounded-full hover:bg-chip-hover active:bg-press";

export default function ChapterList({ videoId, chapters, duration, storyboard, time }: Props) {
  const list = useRef<HTMLUListElement>(null);
  const repeat = useSyncExternalStore(playerStore.subscribe, () => playerStore.get().repeat, () => null);
  const active = chapterAt(chapters, time);

  useEffect(() => {
    const row = list.current?.children[active] as HTMLElement | undefined;
    if (row) list.current!.scrollTo({ top: row.offsetTop });
  }, [active]);

  return (
    <ul ref={list} className="relative min-h-0 flex-1 overflow-y-auto">
      {chapters.map((c, i) => {
        const repeating = repeat?.start === c.start;
        const frame = storyboard ? sprite(storyboard, c.start + 1, 100) : null;
        return (
          <li key={c.start} aria-current={i === active || undefined} className={`relative flex min-h-[72px] items-center px-4 py-2 ${i === active ? "bg-chip" : "hover:bg-hover"}`}>
            <button aria-label={c.title} className="absolute inset-0" onClick={() => seekTo(c.start)} />
            <span className="grid h-14 w-[100px] shrink-0 place-items-center overflow-hidden rounded-lg bg-black">
              {frame && <span className="w-full bg-no-repeat" style={{ ...frame.style, height: frame.height }} />}
            </span>
            <span className="ml-4 min-w-0 flex-1">
              <span translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{c.title}</span>
              <span className="mt-2 inline-block rounded-xs bg-[#def1ff] px-1 py-0.5 text-xs leading-[18px] font-medium text-[#065fd4] dark:bg-[#263850] dark:text-[#3ea6ff]">{formatDuration(c.start)}</span>
            </span>
            {i === active && (
              <span className="relative -mr-2 flex shrink-0">
                <button aria-label="Share" className={round} onClick={() => openShare(videoId, c.start)}>
                  <ShareIcon className="size-6" />
                </button>
                <button
                  aria-label={repeating ? "Repeat chapter is on" : "Repeat chapter is off"}
                  aria-pressed={repeating}
                  className={`${round} ${repeating ? "text-blue" : ""}`}
                  onClick={() => setRepeat(repeating ? null : { start: c.start, end: chapters[i + 1]?.start ?? duration })}
                >
                  <LoopIcon className="size-6" />
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
