"use client";

import SubscribeButton from "@/components/channel/SubscribeButton";
import type { Notify } from "@/lib/subscriptions";

export type WatermarkData = { src: string; from: number; channel: { id: string; name: string }; notify: Notify | null; signedIn: boolean; own: boolean };

export default function Watermark({ data, bottom, size }: { data: WatermarkData; bottom: number; size: number }) {
  return (
    <div className="group/wm absolute right-3 z-[18] flex items-center transition-[bottom] duration-200" style={{ bottom }}>
      {!data.own && (
        <div className="dark mr-2 hidden items-center gap-3 rounded-xl bg-[rgba(15,15,15,0.9)] py-2 pr-2 pl-4 text-white group-hover/wm:flex">
          <span translate="no" className="max-w-[200px] truncate text-sm font-medium">{data.channel.name}</span>
          <SubscribeButton channel={data.channel} initial={data.notify} signedIn={data.signedIn} up />
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={data.src} alt={data.channel.name} className="opacity-50 transition-opacity group-hover/wm:opacity-100" style={{ width: size, height: size }} />
    </div>
  );
}
