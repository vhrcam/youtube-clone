"use client";

import { useEffect, useRef, useState } from "react";
import { onAdBlocked } from "@/components/ads/AdCenter";
import { adEvent } from "@/components/ads/track";
import Avatar from "@/components/Avatar";
import type { Ad } from "@/lib/adTypes";
import AdLink from "./AdLink";
import { adStarted, endAd, showAdInfo } from "./ads";
import { finishAtGap } from "./hls";
import { AdInfoIcon, NextIcon } from "./icons";
import { useAdTracking } from "./useAdTracking";

export function AdBar({ at, className }: { at: number; className: string }) {
  return (
    <div className={className}>
      <div className="h-full bg-[#ffcc00] transition-[width] duration-250 ease-linear" style={{ width: `${Math.min(1, at) * 100}%` }} />
    </div>
  );
}

type Props = {
  ad: Ad;
  index: number;
  count: number;
  time: number;
  next: string;
  show: boolean;
  mini: boolean;
  small: boolean;
  edge: number;
  volume: number;
  muted: boolean;
  onElement: (el: HTMLVideoElement | null) => void;
  onStart: () => void;
  onPlaying: (on: boolean) => void;
  onTime: (time: number) => void;
  onTap: () => void;
  onFullscreen: () => void;
};

export default function AdLayer({ ad, index, count, time, next, show, mini, small, edge, volume, muted, onElement, onStart, onPlaying, onTime, onTap, onFullscreen }: Props) {
  const media = useRef<HTMLVideoElement>(null);
  const [waiting, setWaiting] = useState(true);
  const wait = ad.skipAfter === null ? null : Math.ceil(ad.skipAfter - time);
  const lift = mini ? 12 : 70;

  useAdTracking(
    media,
    ad,
    () => {
      adStarted(ad);
      onStart();
    },
    () => endAd(),
  );

  useEffect(() => {
    const el = media.current!;
    let dead = false;
    let hls: { destroy(): void } | null = null;
    import("hls.js").then(({ default: Hls }) => {
      if (dead) return;
      if (Hls.isSupported()) {
        const instance = new Hls({ maxBufferLength: 15 });
        instance.on(Hls.Events.ERROR, (_, data) => data.fatal && endAd());
        finishAtGap(Hls, instance, el);
        instance.loadSource(ad.hls);
        instance.attachMedia(el);
        hls = instance;
      } else {
        el.onerror = () => endAd();
        el.src = ad.hls;
      }
      el.play().catch(() => setWaiting(false));
    });
    return () => {
      dead = true;
      hls?.destroy();
    };
  }, [ad.hls]);

  useEffect(() => {
    const el = media.current!;
    el.volume = volume;
    el.muted = muted;
  }, [volume, muted]);

  useEffect(() => onAdBlocked((id) => id === ad.channel.id && endAd()), [ad.channel.id]);

  const pause = () => media.current?.pause();

  return (
    <div className="absolute inset-0 bg-black">
      <video
        ref={(el) => {
          media.current = el;
          onElement(el);
        }}
        playsInline
        className="absolute inset-0 size-full"
        onClick={onTap}
        onDoubleClick={() => !mini && onFullscreen()}
        onPlay={() => onPlaying(true)}
        onPause={(e) => !e.currentTarget.ended && onPlaying(false)}
        onPlaying={() => setWaiting(false)}
        onWaiting={() => setWaiting(true)}
        onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)}
      />

      {waiting && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 size-16 -translate-1/2">
          <svg viewBox="0 0 64 64" className="size-full animate-spin [animation-duration:1.2s]">
            <circle cx="32" cy="32" r="26" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeDasharray="120 200" />
          </svg>
        </div>
      )}

      {!mini && (
        <AdLink
          ad={ad}
          seconds={time}
          onFollow={pause}
          className={`absolute flex items-center overflow-hidden rounded-lg bg-white/95 text-[#0f0f0f] transition-[bottom,translate] duration-250 ease-out hover:bg-white ${small ? "min-h-10 max-w-[190px] p-2" : "max-w-[400px] p-3"} ${time >= 2 ? "" : "invisible -translate-x-[200%]"}`}
          style={{ left: edge, bottom: show ? 106 : 45 }}
        >
          <Avatar src={ad.channel.avatar} name={ad.channel.name} size={small ? 24 : 36} />
          <span className={`flex min-w-0 flex-col ${small ? "pr-1 pl-1.5" : "max-w-48 pr-5 pl-2"}`}>
            <span translate="no" className={`line-clamp-2 font-medium ${small ? "text-xs leading-4" : "text-sm leading-5"}`}>{ad.title}</span>
            <span className={`truncate text-[#606060] ${small ? "text-[10px] leading-[14px]" : "text-xs leading-4"}`}>{ad.site}</span>
          </span>
          {!small && <span className="ml-auto h-9 max-w-[140px] shrink-0 truncate rounded-full bg-[#065fd4] px-4 text-sm leading-9 font-medium text-white">{ad.cta}</span>}
        </AdLink>
      )}

      <div
        className="absolute z-10 flex h-7 max-w-[60%] items-center text-xs font-medium whitespace-nowrap transition-[bottom] duration-200 [text-shadow:0_0_2px_#000]"
        style={{ left: edge, bottom: mini ? 12 : show ? lift : 15 }}
      >
        <span className="font-bold tracking-[0.35px]">Sponsored</span>
        <button
          aria-label="My Ad Center"
          className="ml-[5px] opacity-90 drop-shadow-[0_0_2px_#000] hover:opacity-100"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            showAdInfo(ad, media.current);
          }}
        >
          <AdInfoIcon className="size-[13px]" />
        </button>
        {count > 1 && (
          <span className="pl-1">
            • {index + 1} of {count}
          </span>
        )}
        {!mini && (
          <AdLink ad={ad} seconds={time} onFollow={pause} className="ml-4 truncate hover:underline">
            {ad.site}
          </AdLink>
        )}
      </div>

      {wait !== null && (
        <div className="absolute z-10" style={{ right: edge, bottom: lift }}>
          {wait > 0 ? (
            <div className="flex h-9 items-center overflow-hidden rounded bg-black/60 text-sm">
              <span className="min-w-[27px] px-2 text-center tabular-nums">{wait}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={next} alt="" className="h-9 w-[65px] object-cover" />
            </div>
          ) : (
            <button
              className="relative flex h-9 items-center overflow-hidden rounded-full bg-black/60 pr-1.5 pl-4 text-sm font-medium backdrop-blur-lg after:absolute after:inset-0 hover:after:bg-white/10"
              onClick={() => {
                adEvent(ad.id, "skip", time);
                endAd(true);
              }}
            >
              Skip
              <NextIcon className="size-9 p-1.5" />
            </button>
          )}
        </div>
      )}

      {(mini || !show) && <AdBar at={time / ad.duration} className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20" />}
    </div>
  );
}
