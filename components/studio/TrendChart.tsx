"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { formatDuration } from "@/lib/format";
import ReportChart from "./insights/ReportChart";

export type Unit = "%" | "time" | "$" | "hours";
export type Published = { at: number; videos: { id: string; title: string; thumbnail: string; short: boolean }[] }[];

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
const short = (v: number) => compact.format(v);
const count = (v: number) => Math.round(v).toLocaleString("en-US");
const TICKS: Record<Unit, (v: number) => string> = { "%": (v) => `${Math.round(v * 10) / 10}%`, time: formatDuration, $: (v) => `$${v < 1000 ? v.toFixed(2) : short(v)}`, hours: short };
const FULL: Record<Unit, (v: number) => string> = { "%": (v) => `${v.toFixed(1)}%`, time: formatDuration, $: (v) => `$${v.toFixed(2)}`, hours: (v) => v.toFixed(1) };

function Marker({ left, day, videos }: { left: number; day: string; videos: Published[number]["videos"] }) {
  return (
    <div className="group absolute flex -translate-x-1/2 justify-center" style={{ left }}>
      <button type="button" aria-label={`${videos.length} published on ${day}`} className="flex h-4 min-w-4 items-center justify-center rounded bg-muted px-0.5 text-[10px] leading-none font-medium text-studio-bg">
        {videos.length > 1 ? videos.length : <Icon name={videos[0].short ? "shortsFilled" : "playSmall"} size={12} />}
      </button>
      <div className="invisible absolute bottom-full z-20 w-64 pb-2 group-focus-within:visible group-hover:visible">
        <div className="rounded-xl bg-menu py-2 shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]">
          <p className="px-4 py-1 text-xs text-muted">Published {day}</p>
          {videos.slice(0, 5).map((v) => (
            <Link key={v.id} href={`/studio/video/${v.id}/analytics`} className="flex items-center gap-3 px-4 py-1.5 text-sm hover:bg-hover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumbnail} alt="" className="h-8 w-14 shrink-0 rounded object-cover" />
              <span className="line-clamp-1">{v.title}</span>
            </Link>
          ))}
          {videos.length > 5 && <p className="px-4 py-1 text-xs text-muted">and {videos.length - 5} more</p>}
        </div>
      </div>
    </div>
  );
}

export default function TrendChart({ name, values, labels, tips = labels, unit, cap, published }: { name: string; values: (number | null)[]; labels: string[]; tips?: string[]; unit?: Unit; cap?: number; published?: Published }) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <ReportChart
      lines={[{ key: name, label: name, slot: "main", values }]}
      labels={labels}
      tips={tips}
      kind="line"
      height={108}
      axis="right"
      time={unit === "time"}
      whole={!unit}
      cap={cap}
      format={unit ? FULL[unit] : count}
      tick={unit ? TICKS[unit] : short}
      hover={hover}
      onHover={setHover}
      under={published?.length ? ((x) => published.map((p) => <Marker key={p.at} left={x(p.at)} day={labels[p.at]} videos={p.videos} />)) : undefined}
    />
  );
}
