"use client";

import Link from "next/link";
import { type MouseEvent, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { openedFromAd } from "@/components/player/tracking";
import HoverPreview from "@/components/video/HoverPreview";
import Thumbnail from "@/components/video/Thumbnail";
import type { Ad } from "@/lib/adTypes";
import { onAdBlocked, openAdCenter } from "./AdCenter";
import { adEvent, useImpression } from "./track";

const pill = "flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium";

function Buttons({ ad, onHit, onWatch, className = "" }: { ad: Ad; onHit: () => void; onWatch: (e: MouseEvent) => void; className?: string }) {
  const external = /^https?:/.test(ad.href);
  const cta = `${pill} bg-blue text-white hover:opacity-90 dark:text-[#0f0f0f]`;
  return (
    <div className={`flex gap-2 ${className}`}>
      <Link href={`/watch?v=${ad.videoId}`} onClick={onWatch} className={`${pill} bg-chip hover:bg-chip-hover`}>
        <Icon name="playSmall" size={20} />
        Watch
      </Link>
      {external ? (
        <a href={ad.href} target="_blank" rel="noopener" onClick={onHit} className={cta}>
          <span className="truncate">{ad.cta}</span>
          <Icon name="external" size={18} className="shrink-0" />
        </a>
      ) : (
        ad.cta !== "Watch now" && (
          <Link href={ad.href} onClick={onHit} className={cta}>
            {ad.cta}
          </Link>
        )
      )}
    </div>
  );
}

export default function FeedAd({ ad, layout = "card" }: { ad: Ad; layout?: "card" | "row" }) {
  const ref = useImpression(ad.id);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => onAdBlocked((id) => id === ad.channel.id && setBlocked(true)), [ad.channel.id]);
  const hit = () => adEvent(ad.id, "click");
  const watch = `/watch?v=${ad.videoId}`;
  const open = (e: MouseEvent) => {
    hit();
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey) openedFromAd(ad.videoId);
  };
  const info = (
    <button aria-label="My Ad Center" title="My Ad Center" onClick={() => openAdCenter(ad)} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
      <Icon name="more" />
    </button>
  );
  const sponsor = (
    <p className="truncate">
      <span className="font-medium text-text">Sponsored</span> · <span translate="no">{ad.channel.name}</span>
    </p>
  );

  if (blocked) {
    return (
      <div className={`flex items-center justify-center rounded-xl bg-chip p-4 text-center text-sm font-medium ${layout === "card" ? "aspect-video" : "h-[120px]"}`}>
        You won&apos;t see ads from this advertiser anymore
      </div>
    );
  }

  if (layout === "row") {
    return (
      <div ref={ref} className="flex gap-4">
        <Link href={watch} onClick={open} className="w-[360px] max-w-[45%] shrink-0">
          <HoverPreview video={{ id: ad.videoId, duration: ad.duration }} className="overflow-hidden rounded-xl">
            <Thumbnail src={ad.thumbnail} duration={ad.duration} progress={null} />
          </HoverPreview>
        </Link>
        <div className="relative min-w-0 flex-1 pr-10">
          <Link href={watch} onClick={open}>
            <h3 translate="no" className="line-clamp-2 text-lg leading-[26px]">{ad.title}</h3>
          </Link>
          <div className="mt-1 flex items-center gap-2 text-xs leading-[18px] text-muted">
            <Avatar src={ad.channel.avatar} name={ad.channel.name} size={24} />
            {sponsor}
          </div>
          <p translate="no" className="mt-2 line-clamp-2 text-xs leading-[18px] text-muted">{ad.text}</p>
          <Buttons ad={ad} onHit={hit} onWatch={open} className="mt-3 max-w-[320px] max-sm:grid" />
          <div className="absolute -top-2 right-0">{info}</div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="min-w-0">
      <Link href={watch} onClick={open} className="block">
        <HoverPreview video={{ id: ad.videoId, duration: ad.duration }} className="overflow-hidden rounded-xl">
          <Thumbnail src={ad.thumbnail} duration={ad.duration} progress={null} />
        </HoverPreview>
      </Link>
      <div className="mt-3 flex">
        <Link href={`/@${ad.channel.handle}`} className="mr-3 shrink-0" aria-label={ad.channel.name}>
          <Avatar src={ad.channel.avatar} name={ad.channel.name} size={36} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={watch} onClick={open}>
            <h3 translate="no" className="line-clamp-2 text-base leading-[22px] font-medium">{ad.title}</h3>
          </Link>
          <div className="mt-1 text-sm leading-5 text-muted">
            <p translate="no" className="line-clamp-1">{ad.text}</p>
            {sponsor}
          </div>
        </div>
        <div className="-mt-2 -mr-3">{info}</div>
      </div>
      <Buttons ad={ad} onHit={hit} onWatch={open} className="mt-3" />
    </div>
  );
}
