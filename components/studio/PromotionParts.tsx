"use client";

import { useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { useDismiss } from "@/components/Menu";
import type { Goal } from "@/lib/adTypes";
import { SITE } from "@/lib/brand";
import { formatDuration } from "@/lib/format";
import type { PromotableVideo } from "@/lib/promotions";

export type Option = { value: string; label: string };

export function MultiPick({ label, all, options, value, onChange }: { label: string; all: string; options: Option[]; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const names = options.filter((o) => value.includes(o.value)).map((o) => o.label);
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
  const row = "flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-[15px] hover:bg-hover";
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`block w-full rounded-lg border px-3 py-2 text-left ${open ? "border-text ring-1 ring-text" : "border-studio-border"}`}>
        <span className="block text-xs text-muted">{label}</span>
        <span className="mt-1 flex items-center gap-2 text-[15px]">
          <span className="min-w-0 flex-1 truncate">{names.length ? names.join(", ") : all}</span>
          <Icon name="chevronDown" size={20} className="shrink-0 text-muted" />
        </span>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-[280px] overflow-y-auto rounded border border-studio-border bg-studio-card py-1 shadow-xl">
          {options.length > 12 && (
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="w-full border-b border-studio-border bg-transparent px-4 py-2 text-[15px] outline-none placeholder:text-muted" />
          )}
          {!q && (
            <label className={row}>
              <input type="checkbox" checked={!value.length} onChange={() => onChange([])} className="size-[18px] accent-text" />
              {all}
            </label>
          )}
          {shown.map((o) => (
            <label key={o.value} className={row}>
              <input
                type="checkbox"
                checked={value.includes(o.value)}
                onChange={() => onChange(value.includes(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value])}
                className="size-[18px] accent-text"
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

type PreviewProps = { video: PromotableVideo; channel: { name: string; avatar: string | null }; goal: Goal; headline: string; text: string; url: string; cta: string };

const VIEWS = [
  ["feed", "In-feed"],
  ["stream", "In-stream"],
] as const;

export function AdPreview({ video, channel, goal, headline, text, url, cta }: PreviewProps) {
  const [view, setView] = useState<"feed" | "stream">("feed");
  const site = goal === "visits" && URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : SITE;
  const button = goal === "visits" ? cta : goal === "growth" ? "Subscribe" : "Watch now";
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={video.thumbnail.replace("mqdefault", "hq720")} alt="" className={`size-full ${video.isShort ? "object-contain" : "object-cover"}`} />
  );
  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-medium">Preview</h3>
        {video.isShort ? (
          <span className="text-[13px] text-muted">Shorts feed</span>
        ) : (
          <div className="flex rounded-full bg-chip p-0.5 text-xs font-medium">
            {VIEWS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setView(key)} className={`h-7 rounded-full px-3 ${view === key ? "bg-studio-card shadow-sm" : "text-muted"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {video.isShort ? (
        <div className="relative mx-auto mt-3 aspect-[9/16] w-[200px] overflow-hidden rounded-xl bg-black text-white">
          {image}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10 text-xs">
            <p className="font-medium">Sponsored · {channel.name}</p>
            <p className="mt-1 line-clamp-2">{headline}</p>
            <p className="mt-2 rounded-full bg-white py-1.5 text-center font-medium text-[#0f0f0f]">{button}</p>
          </div>
        </div>
      ) : view === "feed" ? (
        <div className="mt-3">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
            {image}
            <span className="absolute right-2 bottom-2 rounded bg-black/60 px-1 text-xs font-medium text-white">{formatDuration(video.duration)}</span>
          </div>
          <div className="mt-3 flex gap-3">
            <Avatar src={channel.avatar} name={channel.name} size={36} />
            <div className="min-w-0 flex-1 text-[13px] leading-5">
              <p className="line-clamp-2 text-[15px] font-medium">{headline || "Your headline"}</p>
              <p className="line-clamp-1 text-muted">{text}</p>
              <p className="truncate text-muted">
                <span className="font-medium text-text">Sponsored</span> · {channel.name}
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2 text-[13px] font-medium">
            <span className="flex h-8 flex-1 items-center justify-center rounded-full bg-chip">Watch</span>
            {button !== "Watch now" && <span className="flex h-8 flex-1 items-center justify-center rounded-full bg-blue text-white dark:text-[#0f0f0f]">{button}</span>}
          </div>
        </div>
      ) : (
        <div className="relative mt-3 aspect-video overflow-hidden rounded-xl bg-black text-white">
          {image}
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-transparent" />
          <div className="absolute bottom-7 left-2 flex max-w-[65%] items-center gap-2 rounded-lg bg-black/60 p-2">
            <Avatar src={channel.avatar} name={channel.name} size={28} />
            <div className="min-w-0 text-[11px] leading-4">
              <p className="truncate font-medium">{headline || "Your headline"}</p>
              <p className="truncate text-white/70">{site}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[11px] font-medium text-[#0f0f0f]">{button}</span>
          </div>
          <span className="absolute bottom-2 left-2 text-[11px]">Sponsored · {site}</span>
          <span className="absolute right-2 bottom-7 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium">Skip</span>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-white/30">
            <span className="block h-full w-1/4 bg-[#fc0]" />
          </span>
        </div>
      )}
    </div>
  );
}
