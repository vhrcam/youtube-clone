"use client";

import Link from "next/link";
import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { premiereMeta } from "@/components/video/premiere";
import { loadRelated } from "@/lib/actions/watch";
import { creditLine } from "@/lib/credits";
import { formatAgoShort, formatCount, formatDuration } from "@/lib/format";
import type { VideoCard } from "@/lib/videos";

const FAR = 0.7;
const STEP = 0.01;

type Pull = { goal: number; at: number; frame: number; timer: number };

function follow(p: Pull, el: HTMLElement) {
  const gap = p.goal - p.at;
  p.at = Math.abs(gap) <= STEP ? p.goal : p.at + Math.sign(gap) * STEP;
  el.style.setProperty("--grid", String(p.at));
  p.frame = p.at === p.goal ? 0 : requestAnimationFrame(() => follow(p, el));
}

function rest(p: Pull, el: HTMLElement | null) {
  cancelAnimationFrame(p.frame);
  window.clearTimeout(p.timer);
  Object.assign(p, { goal: 0, at: 0, frame: 0 });
  el?.style.removeProperty("--grid");
}

function scrolls(from: Element, stop: Element) {
  for (let e: Element | null = from; e && e !== stop; e = e.parentElement) {
    if (e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY)) return true;
  }
  return false;
}

export function useMoreVideos(root: RefObject<HTMLDivElement | null>, videoId: string, enabled: boolean, ending: boolean, onOpen: () => void) {
  const [list, setList] = useState<{ items: VideoCard[]; now: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const pull = useRef<Pull>({ goal: 0, at: 0, frame: 0, timer: 0 });
  const ready = enabled && Boolean(list?.items.length);
  const wanted = (enabled || ending) && !list;

  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    loadRelated(videoId, "all", null)
      .then((page) => !gone && setList({ items: page.items.slice(0, 12), now: Date.now() }))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [videoId, wanted]);

  const settle = () => {
    rest(pull.current, root.current);
    setScrolling(false);
  };

  const toggle = () => {
    settle();
    if (!open) onOpen();
    setOpen(!open);
  };

  const onWheel = useEffectEvent((e: WheelEvent) => {
    const el = root.current;
    const target = e.target as Element;
    if (!el || e.ctrlKey || !e.deltaY) return;
    const inside = Boolean(content.current?.contains(target));
    if (!inside && scrolls(target, el)) return;
    const p = pull.current;
    const moves = !open || (e.deltaY < 0 ? (content.current?.scrollTop ?? 0) <= 0 : p.goal > 0);
    if (!moves) {
      if (!inside) e.preventDefault();
      return;
    }
    e.preventDefault();
    p.goal = Math.min(FAR, Math.max(0, p.goal + ((open ? -1 : 1) * e.deltaY) / window.innerHeight));
    if (p.goal === FAR) return toggle();
    if (p.goal === 0) return settle();
    setScrolling(true);
    if (!p.frame) follow(p, el);
    window.clearTimeout(p.timer);
    if (p.goal < 0.1) p.timer = window.setTimeout(settle, 1000);
  });

  useEffect(() => {
    const el = root.current;
    const p = pull.current;
    if (!ready || !el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      rest(p, el);
      setScrolling(false);
      setOpen(false);
    };
  }, [ready, root]);

  return { list, ready, open: ready && open, scrolling: ready && scrolling, toggle, content };
}

function Tile({ video, now }: { video: VideoCard; now: number }) {
  const live = video.live === "live";
  const soon = premiereMeta(video, now);
  return (
    <Link href={`/watch?v=${video.id}`} className="mb-4 flex h-full flex-col overflow-hidden transition-shadow duration-300 hover:rounded-lg hover:bg-white/10 hover:shadow-[0_0_0_8px_rgba(255,255,255,0.1)] active:bg-white/20">
      <span className="relative block aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={video.thumbnail} alt="" className="size-full object-cover" />
        {live ? (
          <span className="absolute right-2 bottom-2 rounded-xs bg-[rgba(225,0,45,0.9)] p-0.5 text-[13.2px] leading-none font-medium uppercase opacity-90">Live</span>
        ) : (
          !soon && <span className="absolute right-2 bottom-2 rounded-xs bg-black p-0.5 text-[13.2px] leading-none font-medium opacity-75">{formatDuration(video.duration)}</span>
        )}
      </span>
      <span translate="no" className="mt-2 line-clamp-2 text-[16.5px] leading-[19.8px] font-medium">{video.title}</span>
      <span className="mt-1 text-[14.3px] leading-[18.6px] text-white/70">{creditLine(video)}</span>
      <span className="text-[14.3px] leading-[18.6px] text-white/70">
        {soon ?? (live ? `${formatCount(video.watching ?? 0)} watching` : `${formatCount(video.views)} • ${formatAgoShort(video.publishedAt, now)}`)}
      </span>
    </Link>
  );
}

export function EndWall({ items, now }: { items: VideoCard[]; now: number }) {
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 -top-[37px] bottom-0 z-10 bg-[linear-gradient(180deg,transparent,transparent_20%,rgba(0,0,0,0.85))]" />
      <div className="absolute inset-x-0 top-0 bottom-14 z-10 grid grid-cols-3 content-center gap-4 px-6">
        {items.slice(0, 3).map((v) => (
          <Tile key={v.id} video={v} now={now} />
        ))}
      </div>
    </>
  );
}

export default function MoreVideos({ grid, show }: { grid: ReturnType<typeof useMoreVideos>; show: boolean }) {
  const { list, ready, open, scrolling, toggle, content } = grid;
  if (!ready || !list) return null;
  const label = open ? "Hide videos" : "More videos";
  return (
    <>
      {(open || scrolling) && (
        <div
          className="pointer-events-none absolute inset-x-0 -top-[37px] bottom-0 z-10"
          style={{ background: `linear-gradient(180deg, transparent 0, transparent calc(${open ? "20% + var(--grid, 0) * 100%" : "70% - var(--grid, 0) * 100%"}), rgba(0, 0, 0, 0.85) 100%)` }}
        />
      )}
      <div
        className={`pointer-events-none absolute inset-x-0 z-30 bg-[linear-gradient(180deg,transparent,rgba(0,0,0,0.75)_100px,rgba(0,0,0,0.85))] transition-opacity duration-200 ${open ? "bottom-0" : "h-full"} ${open || scrolling || show ? "" : "opacity-0"}`}
        style={{ top: open ? "calc(30% + var(--grid, 0) * 100%)" : "calc(100% - var(--grid, 0) * 100%)" }}
      >
        <button
          aria-label={label}
          aria-keyshortcuts="v"
          onClick={toggle}
          className={`group/more absolute -top-12 left-1/2 ${open || scrolling ? "" : "max-[525px]:-top-26"} grid size-10 -translate-x-1/2 place-items-center rounded-full bg-black/30 before:absolute before:inset-1 before:rounded-full hover:before:bg-white/10 active:before:bg-white/20 ${open || show ? "pointer-events-auto" : ""}`}
        >
          <Icon name={open ? "chevronDown" : "chevronUp"} className="relative drop-shadow-[0_0_1px_rgba(0,0,0,0.8)]" />
          <span className="pointer-events-none absolute bottom-full mb-2.5 hidden rounded-[4px] bg-[rgba(28,28,28,0.9)] px-[9px] py-[5px] text-[13px] leading-[15px] font-medium whitespace-nowrap group-hover/more:block">
            {label} (v)
          </span>
        </button>
        <div ref={content} inert={!open && !scrolling} className={`mt-3 [scrollbar-width:none] ${open ? "absolute inset-0 overflow-y-scroll overscroll-contain" : scrolling ? "" : "opacity-50"}`}>
          <div className={`grid grid-cols-3 gap-4 px-6 max-md:grid-cols-2 min-[2200px]:grid-cols-4 ${open || scrolling ? "pointer-events-auto" : ""}`}>
            {list.items.map((v) => (
              <Tile key={v.id} video={v} now={list.now} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
