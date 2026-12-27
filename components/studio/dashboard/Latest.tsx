"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import type { Stat } from "@/lib/dashboard";
import { secondary } from "../styles";
import Card, { Counts, Row } from "./Card";

type Latest = { id: string; title: string; thumbnail: string; short: boolean; counts: [number, number, number]; period: string; stats: Stat[]; note: string | null };

export default function LatestCard({ video }: { video: Latest }) {
  const [open, setOpen] = useState(true);
  return (
    <Card title={`Latest ${video.short ? "Short" : "video"} performance`}>
      <Link href={`/studio/video/${video.id}/edit`} className="relative mt-3 block aspect-video overflow-hidden rounded-xl bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {video.short && <img src={video.thumbnail} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-xl" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={video.thumbnail} alt="" className={`relative mx-auto h-full object-cover ${video.short ? "" : "w-full"}`} />
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-6 pt-16 pb-2.5">
          <span className="line-clamp-2 text-base leading-[22px] font-medium text-white">{video.title}</span>
        </span>
      </Link>
      <div className="flex h-[52px] items-center justify-between border-b border-studio-border">
        <Counts counts={video.counts} />
        <button aria-label={open ? "Collapse" : "Expand"} aria-expanded={open} onClick={() => setOpen(!open)} className="-mr-2 flex size-9 items-center justify-center rounded-full hover:bg-hover">
          <Icon name={open ? "chevronUp" : "chevronDown"} />
        </button>
      </div>
      {open && (
        <>
          <p className="mt-[18px] text-sm text-muted">{video.period}</p>
          {video.note && <p className="mt-4 rounded-lg bg-chip px-3 py-3 text-sm font-medium">{video.note}</p>}
          <dl className="mt-2.5">
            {video.stats.map((s) => (
              <Row key={s.label} {...s} />
            ))}
          </dl>
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Link href={`/studio/video/${video.id}/analytics`} className={secondary}>
          Go to video insights
        </Link>
        <Link href={`/studio/comments?video=${video.id}`} aria-label="See comments" title="See comments" className="flex size-9 items-center justify-center rounded-full bg-chip hover:bg-chip-hover">
          <Icon name="comment" />
        </Link>
      </div>
    </Card>
  );
}
