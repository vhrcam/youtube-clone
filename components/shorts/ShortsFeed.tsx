"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { onAdBlocked } from "@/components/ads/AdCenter";
import Comments from "@/components/comments/Comments";
import { LINE } from "@/components/comments/context";
import Interstitial, { type Screen } from "@/components/player/Interstitial";
import { closeMini, keep, stored } from "@/components/player/store";
import { loadShorts, loadShortsAd, reactToVideo } from "@/lib/actions/watch";
import { BRAND } from "@/lib/brand";
import type { Reaction } from "@/lib/reactions";
import type { ChannelRef } from "@/lib/session";
import type { Short } from "@/lib/shorts";
import ActionBar from "./ActionBar";
import DescriptionPanel from "./DescriptionPanel";
import { ArrowDownIcon, ArrowUpIcon } from "./icons";
import ShortPlayer, { shortRatio } from "./ShortPlayer";
import SoundPanel from "./SoundPanel";

export type Me = { signedIn: boolean; name: string | null; channel: ChannelRef | null; fast: boolean };
export type Sound = { muted: boolean; volume: number };
export type Panel = "comments" | "description" | "sound" | null;

const TOP = 8;

const SERVER_SOUND: Sound = { muted: false, volume: 1 };
const listeners = new Set<() => void>();
let cached: { raw: string; sound: Sound } | null = null;

const settings = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  sound() {
    const raw = `${localStorage.getItem("player-muted")}|${localStorage.getItem("player-volume")}`;
    if (cached?.raw !== raw) cached = { raw, sound: { muted: stored("player-muted", false), volume: stored("player-volume", 1) } };
    return cached.sound;
  },
  setSound(sound: Sound) {
    keep("player-muted", sound.muted);
    keep("player-volume", sound.volume);
    for (const listener of listeners) listener();
  },
  caption: () => localStorage.getItem("shorts-captions"),
  setCaption(lang: string) {
    localStorage.setItem("shorts-captions", lang);
    for (const listener of listeners) listener();
  },
};

type Gate = { screen: Screen; by?: string; path: string };

function BlockedShort(gate: Gate) {
  return (
    <div className="flex h-full">
      <div className="relative aspect-[9/16] h-full max-w-[calc(100vw-52px)] overflow-hidden rounded-xl">
        <Interstitial {...gate} />
      </div>
      <div className="ml-3 w-12 max-[600px]:hidden" />
    </div>
  );
}

type Props = { initial: Short[]; more: boolean; gate: Gate | null; me: Me; restricted: boolean };

export default function ShortsFeed({ initial, more: initialMore, gate, me, restricted }: Props) {
  const [items, setItems] = useState(initial);
  const [more, setMore] = useState(initialMore);
  const [active, setActive] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [reactions, setReactions] = useState<Record<string, Reaction>>({});
  const [rate, setRate] = useState(1);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  const saved = useSyncExternalStore(settings.subscribe, settings.sound, () => SERVER_SOUND);
  const caption = useSyncExternalStore(settings.subscribe, settings.caption, () => null);
  const [blocked, setBlocked] = useState(false);
  const sound = useMemo(() => (blocked ? { ...saved, muted: true } : saved), [blocked, saved]);
  const scroller = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const adAt = useRef(3);
  const pathname = usePathname();
  const rows: (Short | null)[] = gate ? [null, ...items] : items;
  const current = rows[active] ?? null;
  const currentId = current?.id ?? null;
  const open = panel !== null && current !== null;
  const playerWidth = (Math.max(0, size.h - 40) * 9) / 16;
  const group = playerWidth + 108 + 480;
  const beside = open && size.w >= group + 140;
  const panelWidth = beside ? 480 : Math.min(480, size.w - 32);
  const panelLeft = beside ? (size.w - 36 - group) / 2 + playerWidth + 108 : size.w - 16 - panelWidth;

  const arrows = size.w >= 768;
  const room = arrows ? size.w - 96 : size.w;
  const overlayWidth = (short: Short) => {
    const width = Math.max(0, size.h - 40) * shortRatio(short, open);
    return size.w && room - width < 144 ? Math.min(width, room - 52) : null;
  };

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(wrap.current!);
    return () => observer.disconnect();
  }, []);

  const reactionOf = (s: Short) => reactions[s.id] ?? s.reaction;
  const likesOf = (s: Short) => s.likes - (s.reaction === 1 ? 1 : 0) + (reactionOf(s) === 1 ? 1 : 0);

  const react = (s: Short, value: 1 | -1) => {
    const before = reactionOf(s);
    const next = before === value ? 0 : value;
    setReactions((r) => ({ ...r, [s.id]: next }));
    reactToVideo(s.id, next).catch(() => setReactions((r) => ({ ...r, [s.id]: before })));
  };

  const closePanel = useCallback(() => setPanel(null), []);
  const countChanged = useCallback((n: number) => {
    if (currentId) setCounts((c) => (c[currentId] === n ? c : { ...c, [currentId]: n }));
  }, [currentId]);

  useEffect(() => closeMini(), []);

  const changeSound = useCallback((next: Sound, keep = false) => {
    if (!keep) return setBlocked(next.muted);
    setBlocked(false);
    settings.setSound(next);
  }, []);

  useEffect(() => {
    const root = scroller.current!;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { root, threshold: 0.6 },
    );
    for (const el of root.querySelectorAll("[data-index]")) observer.observe(el);
    return () => observer.disconnect();
  }, [rows.length]);

  const go = useCallback((i: number, behavior: ScrollBehavior = "smooth") => {
    const root = scroller.current;
    const el = root?.querySelector<HTMLElement>(`[data-index="${i}"]`);
    if (root && el) root.scrollTo({ top: el.offsetTop - TOP, behavior });
  }, []);

  useEffect(() => {
    if (!current || current.ad) return;
    document.title = `${current.title} - ${BRAND}`;
    const url = `/shorts/${current.id}`;
    if (location.pathname === url) return;
    if (location.pathname.startsWith("/shorts/")) history.pushState(null, "", url);
    else history.replaceState(null, "", url);
  }, [current]);

  const onPath = useEffectEvent((path: string) => {
    const id = path.split("/")[2];
    const i = rows.findIndex((r) => r?.id === id && !r.ad);
    if (id && i >= 0 && i !== active) go(i, "instant");
  });

  useEffect(() => onPath(pathname), [pathname]);

  useEffect(() => {
    if (!more || loading.current || active < rows.length - 3) return;
    loading.current = true;
    loadShorts(items.filter((s) => !s.ad).map((s) => s.id))
      .then((page) => {
        setItems((list) => [...list, ...page.items.filter((s) => !list.some((x) => x.id === s.id && !x.ad))]);
        setMore(page.more);
      })
      .catch(() => {})
      .finally(() => (loading.current = false));
  }, [active, more, rows.length, items]);

  const addAd = useEffectEvent((ad: Short) => {
    const at = active + (gate ? 1 : 2);
    setItems((list) => (at < list.length ? list.toSpliced(at, 0, ad) : list));
  });

  useEffect(() => {
    if (active < adAt.current) return;
    adAt.current = active + 8;
    loadShortsAd()
      .then((ad) => ad && addAd(ad))
      .catch(() => {});
  }, [active]);

  useEffect(() => onAdBlocked((id) => setItems((list) => list.filter((s) => s.ad?.channel.id !== id))), []);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='dialog'], [role='menu'], [role='slider']")) return;
    e.preventDefault();
    const next = active + (e.key === "ArrowDown" ? 1 : -1);
    if (next >= 0 && next < rows.length) go(next);
  });

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const nav = "absolute right-6 grid size-14 max-[840px]:hidden place-items-center rounded-full bg-chip hover:bg-chip-hover active:bg-press";

  return (
    <div ref={wrap} className="relative h-[calc(100dvh-56px)]">
      <div ref={scroller} className="no-scrollbar relative h-full snap-y snap-mandatory overflow-y-auto pt-2 [scroll-padding-top:8px]">
        {rows.map((short, i) => {
          const width = short && overlayWidth(short);
          return (
            <div
              key={short?.ad?.id ?? short?.id ?? "gate"}
              data-index={i}
              className={`mb-4 flex h-[calc(100dvh-96px)] snap-start justify-center ${width === null ? `min-[840px]:pr-9 max-[840px]:pl-[60px] ${short ? "" : "max-[600px]:pl-0"}` : "min-[840px]:pr-24"}`}
            >
              {short ? (
                <ShortPlayer
                  short={short}
                  overlayWidth={width}
                  active={i === active}
                  near={Math.abs(i - active) <= 1}
                  panelOpen={open}
                  me={me}
                  sound={sound}
                  onSound={changeSound}
                  rate={rate}
                  onRate={setRate}
                  caption={caption}
                  onCaption={settings.setCaption}
                  disliked={reactionOf(short) === -1}
                  onDislike={() => react(short, -1)}
                  onDescription={() => setPanel("description")}
                  actions={
                    <ActionBar
                      short={short}
                      overlay={width !== null}
                      signedIn={me.signedIn}
                      reaction={reactionOf(short)}
                      likes={likesOf(short)}
                      onLike={() => react(short, 1)}
                      comments={counts[short.id] ?? short.commentCount}
                      onComments={() => setPanel(panel === "comments" ? null : "comments")}
                      onSource={() => setPanel(panel === "sound" ? null : "sound")}
                    />
                  }
                />
              ) : (
                <BlockedShort {...gate!} />
              )}
              {beside && <div className="ml-12 w-[480px] shrink-0" />}
            </div>
          );
        })}
      </div>
      {open && current && (
        <div className={`absolute top-2 z-10 h-[calc(100dvh-96px)] overflow-hidden rounded-xl border bg-bg ${LINE}`} style={{ left: panelLeft, width: panelWidth }}>
          {panel === "description" ? (
            <DescriptionPanel key={current.id} short={current} likes={likesOf(current)} onClose={closePanel} />
          ) : panel === "sound" ? (
            <SoundPanel key={current.track ?? current.id} id={current.track ?? current.id} onClose={closePanel} />
          ) : (
            <Comments
              key={current.id}
              videoId={current.id}
              count={counts[current.id] ?? current.commentCount}
              mode={current.commentsMode}
              owner={current.channel}
              me={me}
              panel={{ onClose: closePanel }}
              onCount={countChanged}
              restricted={restricted}
              sort={current.commentsSort}
            />
          )}
        </div>
      )}
      <button aria-label="Previous video" className={`${nav} top-[calc(50%-56px)] ${active > 0 && (!open || beside) ? "" : "invisible"}`} onClick={() => go(active - 1)}>
        <ArrowUpIcon className="size-6" />
      </button>
      <button aria-label="Next video" className={`${nav} top-[calc(50%+16px)] ${active < rows.length - 1 && (!open || beside) ? "" : "invisible"}`} onClick={() => go(active + 1)}>
        <ArrowDownIcon className="size-6" />
      </button>
    </div>
  );
}
