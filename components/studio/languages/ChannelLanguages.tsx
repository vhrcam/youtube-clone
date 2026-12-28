"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Icon } from "@/components/icons";
import { formatDate, formatDuration } from "@/lib/format";
import type { VideoLanguage } from "@/lib/languages";
import type { LanguageVideo } from "@/lib/videoLanguages";
import usePages from "../Pager";
import { tab as tabStyle, tabs } from "../styles";

const TABS = [
  ["all", "All"],
  ["drafts", "Drafts"],
  ["published", "Published"],
] as const;
type Tab = (typeof TABS)[number][0];

const STATUS = { published: "Published", unpublished: "Unpublished", draft: "Draft", automatic: "Automatic" };
const EMPTY = { all: "No videos match your filter", drafts: "No videos with drafts", published: "No videos with published subtitles or translations" };

const inTab = ({ own, translations }: LanguageVideo, tab: Tab) =>
  tab === "drafts"
    ? [own, ...translations].some((l) => l?.subtitles === "draft" || l?.audio === "unpublished")
    : tab === "published"
      ? own?.subtitles === "published" || translations.some((l) => l.title || l.audio === "published" || l.subtitles === "published")
      : true;

function Statuses({ language, own = false }: { language: VideoLanguage; own?: boolean }) {
  return (
    <>
      <td>{own ? "Default track" : language.audio ? STATUS[language.audio] : "–"}</td>
      <td>{language.subtitles ? STATUS[language.subtitles] : "–"}</td>
      <td className="pr-8">{language.title ? "Published" : "–"}</td>
    </>
  );
}

export default function ChannelLanguages({ videos }: { videos: LanguageVideo[] }) {
  const [tab, setTab] = useState<Tab>("all");
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const found = videos.filter((v) => inTab(v, tab) && v.title.toLowerCase().includes(filter.trim().toLowerCase()));
  const { shown, pager } = usePages(found);
  if (!videos.length) return <p className="py-24 text-center text-base text-muted">Upload a video to add subtitles and translations</p>;
  return (
    <>
      <div role="tablist" className={`${tabs} mt-4`}>
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={tabStyle(tab === key)}>
            {label}
          </button>
        ))}
      </div>
      <label className="flex h-14 items-center gap-3">
        <Icon name="filterList" />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" aria-label="Filter by title" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[1000px] table-fixed border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="w-18" />
              <th className="font-medium">Video</th>
              <th className="w-[190px] pl-3 font-medium">Languages</th>
              <th className="w-[120px] font-medium">Modified on</th>
              <th className="w-[120px] font-medium">Audio</th>
              <th className="w-[110px] font-medium">Subtitles</th>
              <th className="w-[162px] pr-8 font-medium">Title &amp; description</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((v) => {
              const languages = [...(v.own ? [v.own] : []), ...v.translations];
              const on = open.includes(v.id);
              const href = `/studio/video/${v.id}/translations`;
              return (
                <Fragment key={v.id}>
                  <tr className={`h-[92px] hover:bg-chip/50 ${on ? "" : "border-b border-studio-border"}`}>
                    <td className="pl-7">
                      {languages.length > 0 && (
                        <button type="button" aria-expanded={on} aria-label={`${on ? "Hide" : "Show"} languages of ${v.title}`} onClick={() => setOpen((list) => (on ? list.filter((id) => id !== v.id) : [...list, v.id]))} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                          <Icon name={on ? "chevronUp" : "chevronDown"} />
                        </button>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex gap-4">
                        <Link href={href} tabIndex={-1} aria-hidden className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={v.thumbnail} alt="" className={`size-full ${v.isShort ? "object-contain" : "object-cover"}`} />
                          <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs font-medium text-white">{formatDuration(v.duration)}</span>
                        </Link>
                        <Link href={href} className="line-clamp-2 h-fit min-w-0 hover:underline">
                          {v.title}
                        </Link>
                      </div>
                    </td>
                    <td className="pl-3">{languages.length || "–"}</td>
                    <td>{languages.length ? formatDate(Math.max(...languages.map((l) => l.modified))) : "–"}</td>
                    <td colSpan={3} />
                  </tr>
                  {on &&
                    languages.map((l, i) => (
                      <tr key={l.lang} className={`h-12 hover:bg-chip/50 ${i === languages.length - 1 ? "border-b border-studio-border" : ""}`}>
                        <td colSpan={2} />
                        <td className="pl-3">{l === v.own ? `${l.name} (video language)` : l.name}</td>
                        <td>{formatDate(l.modified)}</td>
                        <Statuses language={l} own={l === v.own} />
                      </tr>
                    ))}
                </Fragment>
              );
            })}
            {!found.length && (
              <tr>
                <td colSpan={7} className="py-16 text-center text-base text-muted">
                  {EMPTY[filter.trim() ? "all" : tab]}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pager}
    </>
  );
}
