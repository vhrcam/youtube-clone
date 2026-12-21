"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { parseVtt, type Cue } from "@/components/player/captions";
import { mediaTime, seekTo } from "@/components/player/store";
import type { Chapter } from "@/lib/chapters";
import { formatDuration } from "@/lib/format";
import { MoreVertIcon } from "./icons";

type Track = { lang: string; label: string; url: string; auto: boolean };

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

export default function TranscriptPanel({ tracks, chapters }: { tracks: Track[]; chapters: Chapter[] }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(() => (tracks.find((t) => !t.auto) ?? tracks[0])?.lang ?? null);
  const [cues, setCues] = useState<{ lang: string; list: Cue[] } | null>(null);
  const [query, setQuery] = useState("");
  const [time, setTime] = useState(0);
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const list = useRef<HTMLDivElement>(null);
  const touched = useRef(0);
  const track = tracks.find((t) => t.lang === lang) ?? null;

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("yt:transcript", onOpen);
    return () => window.removeEventListener("yt:transcript", onOpen);
  }, []);

  useEffect(() => {
    if (!open || !track) return;
    let live = true;
    fetch(track.url)
      .then((r) => r.text())
      .then((text) => live && setCues({ lang: track.lang, list: parseVtt(text) }))
      .catch(() => live && setCues({ lang: track.lang, list: [] }));
    return () => {
      live = false;
    };
  }, [open, track]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setTime(mediaTime()), 250);
    return () => clearInterval(timer);
  }, [open]);

  const loaded = cues && cues.lang === lang ? cues.list : null;
  const active = loaded ? loaded.findLastIndex((c) => c.start <= time + 0.05) : -1;

  useEffect(() => {
    if (active < 0 || query || performance.now() - touched.current < 3000) return;
    list.current?.querySelector(`[data-cue="${active}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [active, query]);

  if (!open || !track) return null;

  const shown = loaded ? rows(loaded, chapters, query) : [];

  return (
    <div data-open="" className="flex h-full flex-col overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20">
      <div ref={menuRef} className="relative flex h-16 shrink-0 items-center pr-2 pl-4">
        <h2 className="flex-1 text-xl leading-7 font-semibold">Transcript</h2>
        <button aria-label="Transcript settings" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setMenu(!menu)}>
          <MoreVertIcon className="size-6" />
        </button>
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setOpen(false)}>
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
      <label className="mx-4 mb-2 flex h-[42px] shrink-0 items-center rounded-full bg-chip px-3">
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
        className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4"
        onWheel={() => (touched.current = performance.now())}
        onTouchMove={() => (touched.current = performance.now())}
      >
        {!loaded ? null : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{query ? "No results found" : "Transcript is not available"}</p>
        ) : (
          shown.map((row) =>
            row.kind === "chapter" ? (
              <h3 key={row.key} className="-mx-2 mb-2 p-2 text-xl leading-7 font-semibold">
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
                {row.cue.text}
              </button>
            ),
          )
        )}
      </div>
    </div>
  );
}
