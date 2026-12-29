"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { useFinished } from "@/components/player/finished";
import { LoopIcon } from "@/components/player/icons";
import { setListNav } from "@/components/player/list";
import { PlaylistIcon } from "@/components/playlist/icons";
import SignInCard from "@/components/SignInCard";
import { formatDuration } from "@/lib/format";
import { openSave, openShare, sharePlaylist } from "./events";
import { MoreVertIcon, SaveIcon } from "./icons";

export type PanelItem = { id: string; title: string; channel: string; thumbnail: string; duration: number; live: boolean };
export type PanelList = { id: string; title: string; mix: boolean; owner: string | null; thumbnail: string | null; items: PanelItem[] };

type Props = { list: PanelList; videoId: string; index: number; finished?: string[]; now: number; signedIn: boolean };

function More({ children, className = "relative" }: { children: (close: () => void) => React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className={className}>
      <button
        aria-label="Action menu"
        className="grid size-10 place-items-center rounded-full hover:bg-chip-hover active:bg-press"
        onClick={(e) => {
          e.preventDefault();
          setOpen(!open);
        }}
      >
        <MoreVertIcon className="size-6" />
      </button>
      {open && <MenuPanel className="top-10 right-0 w-max min-w-[180px]">{children(close)}</MenuPanel>}
    </div>
  );
}

const shuffled = (count: number, first: number) => {
  const rest = Array.from({ length: count }, (_, i) => i).filter((i) => i !== first);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return first >= 0 ? [first, ...rest] : rest;
};

export default function PlaylistPanel({ list, videoId, index, finished, now, signedIn }: Props) {
  const done = useFinished(finished ?? [], now);
  const [collapsed, setCollapsed] = useState(false);
  const [loop, setLoop] = useState(false);
  const [order, setOrder] = useState<number[] | null>(null);
  const [signIn, setSignIn] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLDivElement>(null);
  const count = list.items.length;
  const href = (i: number) => `/watch?v=${list.items[i].id}&list=${list.id}&index=${i + 1}`;

  let next: number | null;
  let prev: number | null;
  if (order) {
    const at = order.indexOf(index);
    next = order[at + 1] ?? (loop ? order[0] : null);
    prev = at > 0 ? order[at - 1] : loop ? order[order.length - 1] : null;
  } else {
    next = index + 1 < count ? index + 1 : loop && count ? 0 : null;
    prev = index > 0 ? index - 1 : loop && count ? count - 1 : null;
  }
  const nextHref = next === null ? null : href(next);
  const prevHref = prev === null ? null : href(prev);

  useEffect(() => {
    setListNav({ videoId, next: nextHref, prev: prevHref });
  }, [videoId, nextHref, prevHref]);

  useEffect(() => () => setListNav(null), []);

  useEffect(() => {
    const box = scroller.current;
    const row = current.current;
    if (box && row) box.scrollTop = row.offsetTop - box.offsetTop;
  }, [index, collapsed]);

  const translate = list.mix || list.id === "WL" || list.id === "LL" ? undefined : "no";
  const share = () => (list.mix ? openShare(videoId) : sharePlaylist(list.id, list.title, list.thumbnail));
  const headerMenu = (close: () => void) => (
    <MenuItem
      icon={<Icon name="share" />}
      onClick={() => {
        close();
        share();
      }}
    >
      Share
    </MenuItem>
  );
  const subtitle = list.mix ? "Mixes are playlists YouTube makes for you" : [list.owner, `${index >= 0 ? index + 1 : "–"} / ${count}`].filter(Boolean).join(" - ");
  const titleLink = list.mix ? null : `/playlist?list=${list.id}`;

  if (collapsed)
    return (
      <section className="mb-4 flex h-[68px] items-start rounded-xl border border-black/20 bg-chip pt-3 pr-1.5 pl-4 dark:border-white/20">
        <div className="min-w-0 flex-1">
          {next !== null ? (
            <p className="truncate text-sm leading-5">
              <span className="font-medium">Next:</span> <span translate="no">{list.items[next].title}</span>
            </p>
          ) : (
            <p translate={translate} className="truncate text-sm leading-5 font-medium">
              {list.title}
            </p>
          )}
          <p className="mt-1 truncate text-xs leading-[18px] text-muted">{next !== null ? <span translate={translate}>{list.title}</span> : subtitle}</p>
        </div>
        <More>{headerMenu}</More>
        <button aria-label="Expand" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setCollapsed(false)}>
          <Icon name="chevronDown" />
        </button>
      </section>
    );

  return (
    <section className="mb-4 overflow-hidden rounded-xl border border-black/20 dark:border-white/20">
      <div className="relative pt-3 pr-1.5 pl-4">
        <div className="pr-[84px]">
          <h2 translate={translate} className="truncate text-xl leading-7 font-bold" title={list.title}>
            {titleLink ? <Link href={titleLink}>{list.title}</Link> : list.title}
          </h2>
          <p className="mt-1 truncate text-xs leading-[18px] text-muted">{subtitle}</p>
        </div>
        <div className="absolute top-[18px] right-1.5 flex">
          <More>{headerMenu}</More>
          <button aria-label="Collapse" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover active:bg-press" onClick={() => setCollapsed(true)}>
            <Icon name="close" />
          </button>
        </div>
        <div className="flex h-10 items-center">
          {!list.mix && (
            <div className="-ml-2.5 flex gap-1">
              <button
                aria-label={loop ? "Turn off loop" : "Loop playlist"}
                aria-pressed={loop}
                className={`grid size-10 place-items-center rounded-full ${loop ? "bg-chip-active text-chip-active-text" : "hover:bg-chip-hover"}`}
                onClick={() => setLoop(!loop)}
              >
                <LoopIcon className="size-6" />
              </button>
              <button
                aria-label={order ? "Turn off shuffle" : "Shuffle playlist"}
                aria-pressed={Boolean(order)}
                className={`grid size-10 place-items-center rounded-full ${order ? "bg-chip-active text-chip-active-text" : "hover:bg-chip-hover"}`}
                onClick={() => setOrder(order ? null : shuffled(count, index))}
              >
                <PlaylistIcon name="shuffle" />
              </button>
            </div>
          )}
          <More className="relative ml-auto">{headerMenu}</More>
        </div>
      </div>
      <div ref={scroller} className="max-h-[422px] overflow-y-auto pb-1">
        {list.items.map((item, i) => {
          const playing = i === index;
          return (
            <div key={`${item.id}:${i}`} ref={playing ? current : undefined} className={`group relative ${playing ? "bg-[rgba(221,226,235,0.95)] dark:bg-white/10" : "hover:bg-chip"}`}>
              <Link href={href(i)} className="flex h-[70px] items-center py-1 pr-12">
                <span className="w-6 shrink-0 text-center text-xs leading-[18px] text-muted">
                  {playing ? (
                    "▶"
                  ) : finished && done.has(item.id) ? (
                    <span role="img" aria-label="Complete">
                      <PlaylistIcon name="done" className="mx-auto size-4 text-text" />
                    </span>
                  ) : (
                    !list.mix && i + 1
                  )}
                </span>
                <span className="relative h-14 w-[100px] shrink-0 overflow-hidden rounded-lg bg-skeleton">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.thumbnail} alt="" loading="lazy" className="size-full object-cover" />
                  <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">
                    {item.live ? "LIVE" : formatDuration(item.duration)}
                  </span>
                </span>
                <span className="ml-2 min-w-0 flex-1 self-start">
                  <span translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{item.title}</span>
                  <span className="mt-1 block truncate text-xs leading-[18px] text-muted">{item.channel}</span>
                </span>
              </Link>
              <More className="absolute top-[15px] right-2 opacity-0 group-hover:opacity-100 has-[[role=menu]]:opacity-100">
                {(close) => (
                  <>
                    <MenuItem
                      icon={<SaveIcon className="size-6" />}
                      onClick={() => {
                        close();
                        if (signedIn) openSave(item.id);
                        else setSignIn(true);
                      }}
                    >
                      Save to playlist
                    </MenuItem>
                    <MenuItem
                      icon={<Icon name="share" />}
                      onClick={() => {
                        close();
                        openShare(item.id);
                      }}
                    >
                      Share
                    </MenuItem>
                  </>
                )}
              </More>
            </div>
          );
        })}
      </div>
      {signIn && <SignInCard title="Want to watch this again later?" text="Sign in to add this video to a playlist." onClose={() => setSignIn(false)} />}
    </section>
  );
}
