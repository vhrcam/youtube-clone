"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import Avatar from "@/components/Avatar";
import SubscribeButton from "@/components/channel/SubscribeButton";
import { Icon } from "@/components/icons";
import { stored } from "@/components/player/store";
import { openCards } from "@/components/watch/events";
import type { ShownCard, ShownElement } from "@/lib/endscreens";
import { formatDuration, formatSubscribers } from "@/lib/format";
import type { Notify } from "@/lib/subscriptions";
import { HideIcon, ShowIcon } from "./icons";
import { countElement, openedFrom } from "./tracking";

export type EndScreenData = { elements: ShownElement[]; cards: ShownCard[]; notify: Notify | null; signedIn: boolean; own: boolean };

type Frame = { x: number; y: number; w: number; h: number };

const TEASE = 5;

function Element({ e, videoId, frame, visible, data }: { e: ShownElement; videoId: string; frame: Frame; visible: boolean; data: EndScreenData }) {
  const report = (clicked: boolean) => countElement(videoId, e.id, clicked);
  const shown = useEffectEvent(() => report(false));
  useEffect(() => {
    if (visible) shown();
  }, [visible]);
  const box = { left: frame.x + e.left * frame.w, top: frame.y + e.top * frame.h, width: e.width * frame.w, height: e.height * frame.h };
  const big = frame.w > 1100;
  const shell = `absolute shadow-[0_0_4px_rgba(0,0,0,0.5)] transition-opacity duration-200 hover:z-20 ${visible ? "" : "pointer-events-none opacity-0"}`;
  const heading = `font-medium ${big ? "text-[21px] leading-6" : "text-[15px] leading-[18px]"}`;

  if (e.video || e.playlist) {
    const { title, thumbnail } = (e.video ?? e.playlist)!;
    return (
      <Link
        href={e.video ? `/watch?v=${e.video.id}` : `/watch?v=${e.playlist!.firstVideo}&list=${e.playlist!.id}`}
        inert={!visible}
        onClick={(click) => {
          report(true);
          openedFrom("endscreen", e.video?.id ?? e.playlist!.firstVideo, click);
        }}
        className={`${shell} z-10 overflow-hidden rounded-xl border border-white/40 bg-[#272727] text-white/80 hover:border-white ${big ? "text-lg leading-[23px]" : "text-sm leading-[18px]"}`}
        style={box}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumbnail && <img src={thumbnail} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className="absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-black to-transparent opacity-80" />
        <span translate="no" className={`absolute line-clamp-2 text-white [text-shadow:0_1px_0_rgba(0,0,0,0.4)] ${heading} ${big ? "inset-x-5 top-[18px]" : "inset-x-3 top-2.5"}`}>{title}</span>
        {e.video ? (
          <span className="absolute right-1.5 bottom-1.5 rounded-xs bg-black/80 px-1.5 py-1">{e.video.live === "live" ? "LIVE" : formatDuration(e.video.duration)}</span>
        ) : (
          <span className={`absolute inset-x-0 bottom-0 flex items-center gap-2 bg-black/75 px-2 ${big ? "h-10" : "h-8"}`}>
            <Icon name="playlists" />
            {e.playlist!.count} videos
          </span>
        )}
      </Link>
    );
  }

  const channel = e.channel!;
  const unit = big ? 16 : 8;
  const [near, far] = e.left + e.width / 2 > 0.5 ? (["right", "left"] as const) : (["left", "right"] as const);
  return (
    <div className={`${shell} group/ce z-10 rounded-full`} style={box} inert={!visible} onClick={(click) => (click.target as HTMLElement).closest("a, button") && report(true)}>
      <div
        className="absolute hidden items-center rounded-lg bg-white text-[#0f0f0f] shadow-[0_0_4px_#000] [--chip-hover:rgba(0,0,0,0.1)] [--chip:rgba(0,0,0,0.05)] [--cta-text:#0f0f0f] [--cta:#fff] [--text:#0f0f0f] group-hover/ce:flex"
        style={{
          insetBlock: -unit,
          [near]: -unit,
          width: box.width + (big ? 344 : 216),
          [near === "left" ? "paddingLeft" : "paddingRight"]: box.width + 3 * unit,
          [far === "left" ? "paddingLeft" : "paddingRight"]: 2 * unit,
        }}
      >
        <div className="min-w-0 flex-1">
          <Link translate="no" href={`/@${channel.handle}`} className={`block truncate text-[#167ac6] ${heading}`}>
            {channel.name}
          </Link>
          {e.kind === "subscribe" && !data.own && <SubscribeButton channel={{ id: channel.id, name: channel.name }} initial={data.notify} signedIn={data.signedIn} />}
          <p className={`mt-2 line-clamp-3 border-t border-[#ebebeb] pt-2 text-[#767676] ${big ? "text-lg leading-[21px]" : "text-xs leading-[14px]"}`}>
            {(e.kind === "channel" && e.message) || formatSubscribers(channel.subscribers)}
          </p>
        </div>
      </div>
      <Link href={`/@${channel.handle}`} aria-label={channel.name} className="relative block size-full overflow-hidden rounded-full">
        <Avatar src={channel.avatar} name={channel.name} size={Math.round(box.width)} />
      </Link>
    </div>
  );
}

const cardText = (c: ShownCard) => c.teaser || c.video?.title || c.playlist?.title || c.channel?.name || "";

type Props = { videoId: string; data: EndScreenData; time: number; size: { w: number; h: number }; show: boolean; hidden: boolean; channelName: string };

export default function EndScreen({ videoId, data, time, size, show, hidden, channelName }: Props) {
  const [off, setOff] = useState(false);
  const [cards] = useState(() => stored("player-cards", true));
  const fw = Math.min(size.w, (size.h * 16) / 9);
  const frame = { w: fw, h: (fw * 9) / 16, x: (size.w - fw) / 2, y: (size.h - (fw * 9) / 16) / 2 };
  const active = data.cards.filter((c) => cards && c.at <= time);
  const teaser = active.findLast((c) => time < c.at + TEASE);
  const showing = (e: ShownElement) => time >= e.start && (e.end === undefined || time < e.end);
  const ending = data.elements.some(showing);
  const teased = hidden ? undefined : teaser?.id;
  useEffect(() => {
    if (teased) countElement(videoId, `teaser:${teased}`, false);
  }, [videoId, teased]);
  if (hidden) return null;

  const open = () => {
    countElement(videoId, `teaser:${(teaser ?? active.at(-1)!).id}`);
    openCards();
  };

  return (
    <>
      {!off && data.elements.map((e) => <Element key={e.id} e={e} videoId={videoId} frame={frame} visible={showing(e)} data={data} />)}
      {ending && (
        <button
          aria-label={off ? "Show endscreen cards" : "Hide endscreen cards"}
          aria-pressed={off}
          onClick={() => setOff(!off)}
          className={`absolute right-3 z-20 flex h-6 items-center gap-1 rounded-full bg-white px-2 text-xs font-medium text-black ${active.length ? "top-12" : "top-3"}`}
        >
          {off ? <ShowIcon className="size-3" /> : <HideIcon className="size-3" />}
          {off ? "Show" : "Hide"}
        </button>
      )}
      {active.length > 0 && (show || teaser) && (
        <div className="absolute top-1.5 right-[11px] z-30 flex items-center gap-2">
          {teaser && (
            <button className="h-10 max-w-[min(360px,45vw)] truncate rounded-full bg-black/60 px-4 text-sm font-medium hover:bg-black/80" onClick={open}>
              {cardText(teaser)}
            </button>
          )}
          <button aria-label="Show cards" title={`More from ${channelName}`} className="grid size-10 place-items-center" onClick={open}>
            <Icon name="info" />
          </button>
        </div>
      )}
    </>
  );
}
