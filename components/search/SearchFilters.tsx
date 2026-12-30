"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { useEscape } from "@/components/useEscape";

const GROUPS: { title: string; key: string; multi?: boolean; options: [string, string][] }[] = [
  { title: "Type", key: "type", options: [["video", "Videos"], ["short", "Shorts"], ["channel", "Channels"], ["playlist", "Playlists"], ["movie", "Movies"]] },
  { title: "Upload date", key: "date", options: [["today", "Today"], ["week", "This week"], ["month", "This month"], ["year", "This year"]] },
  { title: "Duration", key: "duration", options: [["short", "Under 3 minutes"], ["medium", "3 - 20 minutes"], ["long", "Over 20 minutes"]] },
  {
    title: "Features",
    key: "features",
    multi: true,
    options: [["live", "Live"], ["4k", "4K"], ["hd", "HD"], ["cc", "Subtitles/CC"], ["creativecommons", "Creative Commons"], ["360", "360°"], ["vr180", "VR180"], ["3d", "3D"], ["hdr", "HDR"], ["location", "Location"], ["purchased", "Purchased"]],
  },
  { title: "Prioritize", key: "sort", options: [["relevance", "Relevance"], ["popularity", "Popularity"]] },
];

export default function SearchFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  useEscape(() => setOpen(false), open);

  const toggle = (key: string, value: string, multi?: boolean) => {
    const next = new URLSearchParams(params.toString());
    if (multi) {
      const set = new Set((next.get(key) ?? "").split(",").filter(Boolean));
      if (set.has(value)) set.delete(value);
      else set.add(value);
      if (set.size) next.set(key, [...set].join(","));
      else next.delete(key);
    } else if (next.get(key) === value || (key === "sort" && value === "relevance")) next.delete(key);
    else next.set(key, value);
    next.delete("chip");
    setOpen(false);
    router.push(`/results?${next.toString().replace(/%20/g, "+")}`);
  };

  const selected = (key: string, value: string) => (params.get(key) ?? (key === "sort" ? "relevance" : "")).split(",").includes(value);

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full pr-3 pl-2 text-sm font-medium hover:bg-hover">
        <Icon name="filters" />
        Filters
      </button>
      {open && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="Search filters" className="max-h-full w-[1000px] max-w-full overflow-y-auto rounded-xl bg-menu p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">Search filters</h2>
              <button aria-label="Close" onClick={() => setOpen(false)} className="-mr-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-5">
              {GROUPS.map((g) => (
                <div key={g.key}>
                  <h3 className="border-b border-divider pb-3 text-xs font-medium tracking-wide uppercase">{g.title}</h3>
                  <div className="pt-2">
                    {g.options.map(([value, label]) => {
                      const on = selected(g.key, value);
                      return (
                        <button key={value} onClick={() => toggle(g.key, value, g.multi)} className={`flex w-full items-center justify-between py-2 text-left text-sm ${on ? "font-medium" : "text-muted hover:text-text"}`}>
                          {label}
                          {on && g.key !== "sort" && <Icon name="close" size={16} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
