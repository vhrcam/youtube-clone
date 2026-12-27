"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import SubscribeButton from "@/components/channel/SubscribeButton";
import { Icon } from "@/components/icons";
import { stored } from "@/components/player/store";
import { creditLine } from "@/lib/credits";
import type { ShownCard, ShownElement } from "@/lib/endscreens";
import { formatDuration, formatSubscribers, formatViews } from "@/lib/format";
import type { Notify } from "@/lib/subscriptions";

export type EndScreenData = { elements: ShownElement[]; cards: ShownCard[]; notify: Notify | null; signedIn: boolean; own: boolean };

type Frame = { x: number; y: number; w: number; h: number };

const TEASE = 5;

function Thumb({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
  ) : (
    <span className="absolute inset-0 bg-[#272727]" />
  );
}

function Element({ e, frame, visible, data, font }: { e: ShownElement; frame: Frame; visible: boolean; data: EndScreenData; font: number }) {
  const box = { left: frame.x + e.left * frame.w, top: frame.y + e.top * frame.h, width: e.width * frame.w, height: e.height * frame.h };
  const fade = `absolute transition-opacity duration-500 hover:z-20 ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`;
  const right = e.left + e.width / 2 > 0.5;

  if (e.video || e.playlist) {
    const href = e.video ? `/watch?v=${e.video.id}` : `/watch?v=${e.playlist!.firstVideo}&list=${e.playlist!.id}`;
    const title = e.video ? e.video.title : e.playlist!.title;
    const meta = e.video ? `${creditLine(e.video)} • ${formatViews(e.video.views)}` : `${e.playlist!.count} videos`;
    return (
      <Link href={href} className={`${fade} group/ce z-10 overflow-hidden rounded-lg bg-black outline-2 -outline-offset-2 outline-transparent hover:outline-white`} style={{ ...box, fontSize: font }}>
        <Thumb src={e.video ? e.video.thumbnail : e.playlist!.thumbnail} />
        {e.video ? (
          <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-[0.9em] leading-[1.4] font-medium">{e.video.live === "live" ? "LIVE" : formatDuration(e.video.duration)}</span>
        ) : (
          <span className="absolute inset-y-0 right-0 flex w-[40%] flex-col items-center justify-center gap-1 bg-black/70">
            <span className="text-[1.3em] font-medium">{e.playlist!.count}</span>
            <Icon name="playlists" size={Math.round(font * 1.8)} />
          </span>
        )}
        <span className="absolute inset-0 hidden flex-col bg-gradient-to-b from-black/85 via-black/40 to-transparent p-[0.7em] group-hover/ce:flex">
          <span className="line-clamp-2 text-[1.15em] leading-[1.3] font-bold">{title}</span>
          <span className="mt-1 truncate text-[0.95em] leading-[1.3] text-white/80">{meta}</span>
        </span>
      </Link>
    );
  }

  const channel = e.channel!;
  return (
    <div className={`${fade} group/ce z-10`} style={{ ...box, fontSize: font }}>
      <Link href={`/@${channel.handle}`} aria-label={channel.name} className="block size-full overflow-hidden rounded-full ring-1 ring-white/70 hover:ring-2 hover:ring-white">
        <Avatar src={channel.avatar} name={channel.name} size={Math.round(box.width)} />
      </Link>
      <div className={`dark absolute top-1/2 z-20 hidden w-max max-w-[300px] -translate-y-1/2 rounded-xl bg-[rgba(15,15,15,0.9)] p-3 text-white group-hover/ce:block ${right ? "right-full mr-2" : "left-full ml-2"}`}>
        <Link href={`/@${channel.handle}`} className="block text-sm leading-5 font-medium">
          {channel.name}
        </Link>
        {e.kind === "channel" && e.message && <p className="mt-1 text-xs leading-[18px] text-white/80">{e.message}</p>}
        <p className="mt-1 text-xs leading-[18px] text-white/70">{formatSubscribers(channel.subscribers)}</p>
        {e.kind === "subscribe" && !data.own && (
          <div className="mt-3">
            <SubscribeButton channel={{ id: channel.id, name: channel.name }} initial={data.notify} signedIn={data.signedIn} />
          </div>
        )}
      </div>
    </div>
  );
}

const cardText = (c: ShownCard) => c.teaser || c.video?.title || c.playlist?.title || c.channel?.name || "";

function CardRow({ c }: { c: ShownCard }) {
  if (c.channel)
    return (
      <Link href={`/@${c.channel.handle}`} className="flex gap-3 rounded-lg p-2 hover:bg-white/10">
        <Avatar src={c.channel.avatar} name={c.channel.name} size={56} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm leading-5 font-medium">{c.channel.name}</span>
          {c.message && <span className="mt-0.5 line-clamp-2 text-xs leading-[18px] text-white/80">{c.message}</span>}
          <span className="block text-xs leading-[18px] text-white/70">{formatSubscribers(c.channel.subscribers)}</span>
        </span>
      </Link>
    );
  const video = c.video;
  const playlist = c.playlist;
  const href = video ? `/watch?v=${video.id}` : `/watch?v=${playlist!.firstVideo}&list=${playlist!.id}`;
  return (
    <Link href={href} className="flex gap-3 rounded-lg p-2 hover:bg-white/10">
      <span className="relative aspect-video w-[120px] shrink-0 overflow-hidden rounded-lg">
        <Thumb src={video ? video.thumbnail : playlist!.thumbnail} />
        <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-xs leading-[18px] font-medium">
          {video ? formatDuration(video.duration) : `${playlist!.count} videos`}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm leading-5 font-medium">{video ? video.title : playlist!.title}</span>
        <span className="mt-0.5 block truncate text-xs leading-[18px] text-white/70">{video ? `${creditLine(video)} • ${formatViews(video.views)}` : "Playlist"}</span>
      </span>
    </Link>
  );
}

type Props = { data: EndScreenData; time: number; size: { w: number; h: number }; show: boolean; hidden: boolean; channelName: string };

export default function EndScreen({ data, time, size, show, hidden, channelName }: Props) {
  const [open, setOpen] = useState(false);
  const [cards] = useState(() => stored("player-cards", true));
  const fw = Math.min(size.w, (size.h * 16) / 9);
  const frame = { w: fw, h: (fw * 9) / 16, x: (size.w - fw) / 2, y: (size.h - (fw * 9) / 16) / 2 };
  const font = Math.max(10, Math.min(16, frame.w * 0.0135));
  const active = data.cards.filter((c) => cards && c.at <= time);
  const teaser = active.findLast((c) => time < c.at + TEASE);

  return (
    <>
      {!hidden && data.elements.map((e) => <Element key={e.id} e={e} frame={frame} visible={time >= e.start} data={data} font={font} />)}
      {!hidden && active.length > 0 && !open && (show || teaser) && (
        <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
          {teaser && (
            <button className="h-10 max-w-[min(360px,45vw)] truncate rounded-full bg-black/60 px-4 text-sm font-medium hover:bg-black/80" onClick={() => setOpen(true)}>
              {cardText(teaser)}
            </button>
          )}
          <button aria-label="Show cards" className="grid size-10 place-items-center rounded-full bg-black/30 hover:bg-black/60" onClick={() => setOpen(true)}>
            <Icon name="info" />
          </button>
        </div>
      )}
      {open && (
        <div className="absolute inset-y-0 right-0 z-[15] flex w-[min(384px,50%)] flex-col bg-[rgba(15,15,15,0.92)] text-white">
          <div className="flex h-12 shrink-0 items-center pr-1 pl-4">
            <span className="flex-1 truncate text-sm font-medium">From {channelName}</span>
            <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-white/10" onClick={() => setOpen(false)}>
              <Icon name="close" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {(active.length ? active : data.cards).map((c) => (
              <CardRow key={c.id} c={c} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
