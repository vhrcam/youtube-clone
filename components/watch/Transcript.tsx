"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { parseVtt, type Cue } from "@/components/player/captions";
import { seekTo } from "@/components/player/store";
import type { Chapter } from "@/lib/chapters";
import { formatDuration } from "@/lib/format";

export type Track = { lang: string; label: string; url: string; auto: boolean };

type Row = { kind: "chapter"; key: string; title: string } | { kind: "cue"; key: string; cue: Cue; index: number };

function rows(cues: Cue[], chapters: Chapter[], query: string): Row[] {
  const q = query.trim().toLowerCase();
  const out: Row[] = [];
  let next = 0;
  cues.forEach((cue, i) => {
    while (!q && next < chapters.length && chapters[next].start <= cue.start) {
      out.push({ kind: "chapter", key: `c${next}`, title: `Chapter ${next + 1}: ${chapters[next].title}` });
      next++;
    }
    if (!q || cue.text.toLowerCase().includes(q)) out.push({ kind: "cue", key: `s${i}`, cue, index: i });
  });
  return out;
}

export default function Transcript({ track, chapters, time, tabbed }: { track: Track; chapters: Chapter[]; time: number; tabbed: boolean }) {
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const touched = useRef(0);

  useEffect(() => {
    let live = true;
    fetch(track.url)
      .then((r) => r.text())
      .then((text) => live && setCues(parseVtt(text)))
      .catch(() => live && setCues([]));
    return () => {
      live = false;
    };
  }, [track.url]);

  const active = cues ? cues.findLastIndex((c) => c.start <= time + 0.05) : -1;

  useEffect(() => {
    if (active < 0 || query || performance.now() - touched.current < 3000) return;
    list.current?.querySelector(`[data-cue="${active}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [active, query]);

  const shown = cues ? rows(cues, chapters, query) : [];

  return (
    <>
      <label className={`mx-4 flex h-[42px] shrink-0 items-center rounded-full bg-chip px-3 ${tabbed ? "mt-[7px]" : "mb-2"}`}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search transcript"
          aria-label="Search transcript"
          className="min-w-0 flex-1 bg-transparent text-base leading-[22px] outline-none placeholder:text-muted"
        />
        {query && (
          <button aria-label="Clear search" className="grid size-8 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setQuery("")}>
            <Icon name="close" size={20} />
          </button>
        )}
      </label>
      <div
        ref={list}
        className={`min-h-0 flex-1 overflow-y-auto px-4 pb-4 ${tabbed ? "" : "pt-2"}`}
        onWheel={() => (touched.current = performance.now())}
        onTouchMove={() => (touched.current = performance.now())}
      >
        {!cues ? null : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{query ? "No results found" : "Transcript is not available"}</p>
        ) : (
          shown.map((row) =>
            row.kind === "chapter" ? (
              <h3 translate="no" key={row.key} className="-mx-2 mb-2 p-2 text-xl leading-7 font-semibold">
                {row.title}
              </h3>
            ) : (
              <button
                key={row.key}
                data-cue={row.index}
                className={`mb-4 block w-full text-left text-lg leading-[26px] font-medium ${row.index === active ? "text-text" : "text-muted hover:text-text"}`}
                onClick={() => {
                  touched.current = 0;
                  seekTo(row.cue.start);
                }}
              >
                <span
                  className={`mr-2 inline-block rounded-full px-1.5 py-0.5 align-[2px] text-xs leading-[18px] font-medium ${
                    row.index === active ? "bg-[rgba(217,54,130,0.13)] text-[#911750] dark:bg-[rgba(255,78,151,0.2)] dark:text-[#ff99c8]" : "bg-chip text-muted"
                  }`}
                >
                  {formatDuration(row.cue.start)}
                </span>
                <span translate="no">{row.cue.text}</span>
              </button>
            ),
          )
        )}
      </div>
    </>
  );
}
