"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";

export type HeroItem = {
  id: string;
  title: string;
  image: string;
  thumb: string;
  meta: string;
  text?: string;
  live: boolean;
  channel: { name: string; handle: string; avatar: string | null; verified: boolean };
};

function useRotation(count: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % count), 8000);
    return () => clearTimeout(timer);
  }, [index, paused, count]);
  return { index, setIndex, hover: { onMouseEnter: () => setPaused(true), onMouseLeave: () => setPaused(false) } };
}

function Strip({ items, index, onPick, size }: { items: HeroItem[]; index: number; onPick: (i: number) => void; size: string }) {
  if (items.length < 2) return null;
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
      {items.map((item, i) => (
        <button key={item.id} aria-label={item.title} onClick={() => onPick(i)} className={`group relative shrink-0 ${size}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.thumb} alt="" className={`size-full rounded object-cover transition-opacity ${i === index ? "" : "opacity-60 group-hover:opacity-100"}`} />
          {i === index && <span className="absolute inset-x-0 -bottom-2 h-0.5 bg-white" />}
        </button>
      ))}
    </div>
  );
}

export function TopicHero({ items }: { items: HeroItem[] }) {
  const { index, setIndex, hover } = useRotation(items.length);
  const item = items[index];
  if (!item) return null;
  return (
    <div {...hover} className="relative h-[460px] overflow-hidden bg-black text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={item.id}
        src={item.image}
        alt=""
        className="absolute top-0 right-0 h-full w-[68%] object-cover [mask-image:linear-gradient(to_right,transparent,black_35%,black_85%,transparent)]"
      />
      <div className="relative flex h-full max-w-[720px] flex-col justify-end px-6 pb-12">
        <Link href={`/watch?v=${item.id}`} className="block">
          <p className="text-lg leading-[26px] font-medium">{item.meta}</p>
          <h2 translate="no" className="mt-6 line-clamp-2 text-[44px] leading-[60px] font-bold max-sm:text-3xl max-sm:leading-10">{item.title}</h2>
        </Link>
        <div className="mt-10">
          <Strip items={items} index={index} onPick={setIndex} size="h-10 w-[72px]" />
        </div>
      </div>
    </div>
  );
}

export function PanelHero({ items }: { items: HeroItem[] }) {
  const { index, setIndex, hover } = useRotation(items.length);
  const item = items[index];
  if (!item) return null;
  return (
    <div {...hover} className="relative aspect-[2.35/1] max-h-[490px] min-h-[320px] w-full overflow-hidden rounded-2xl sm:max-[1150px]:min-h-[360px] bg-black text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={item.id} src={item.image} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent" />
      <div className="relative flex h-full max-w-[60%] flex-col justify-center px-16 max-[1150px]:justify-start max-[1150px]:pt-8 max-sm:max-w-full max-sm:px-6">
        <Link translate="no" href={`/watch?v=${item.id}`} className="line-clamp-2 text-4xl leading-[48px] font-bold max-[1150px]:text-3xl max-[1150px]:leading-10 max-sm:text-2xl">
          {item.title}
        </Link>
        {item.text ? (
          <p translate="no" className="mt-4 line-clamp-3 max-[1150px]:line-clamp-2 text-base leading-[22px] whitespace-pre-line text-white/90">{item.text}</p>
        ) : (
          <Link href={`/@${item.channel.handle}`} className="mt-4 flex items-center gap-2 text-base font-medium">
            <Avatar src={item.channel.avatar} name={item.channel.name} size={24} />
            <span translate="no" className="truncate">{item.channel.name}</span>
            {item.channel.verified && <Icon name="verified" size={14} className="shrink-0 text-white/70" />}
            {item.live && (
              <span className="flex items-center gap-0.5 rounded-sm px-1 text-xs leading-[18px] font-medium [background:rgba(225,0,45,0.9)]">
                <Icon name="live" size={12} />
                LIVE
              </span>
            )}
          </Link>
        )}
        <Link href={`/watch?v=${item.id}`} className="mt-4 flex h-10 w-fit items-center rounded-full bg-white px-4 text-[15px] font-medium text-[#0f0f0f] hover:bg-[#d9d9d9]">
          {item.live ? "Watch live" : "Watch now"}
        </Link>
      </div>
      <div className="absolute inset-x-10 bottom-10 max-sm:inset-x-6 max-sm:bottom-6">
        <Strip items={items} index={index} onPick={setIndex} size="h-[54px] w-24" />
      </div>
    </div>
  );
}
