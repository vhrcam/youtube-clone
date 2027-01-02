"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { VIS } from "@/components/playlist/labels";
import { formatDate } from "@/lib/format";
import type { PlaylistFormat } from "@/lib/playlists";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import FilterBar, { type Filter, type FilterKind, passes } from "../FilterBar";
import usePages from "../Pager";
import FeedStatus from "./FeedStatus";
import PlaylistOptions from "./PlaylistOptions";

const TYPES = { podcast: "Podcast", course: "Course" };
const KINDS: FilterKind<StudioPlaylist>[] = [{ key: "title", label: "Title", get: (p) => p.title }];
const EMPTY = {
  playlist: ["playlists", "No playlists yet", "Create a playlist to organize your videos."],
  podcast: ["podcasts", "No podcasts yet", "Create a podcast, or set one of your playlists as a podcast."],
  course: ["courses", "No courses yet", "Create a course, or set one of your playlists as a course."],
} satisfies Record<string, [IconName, string, string]>;

export default function PlaylistTable({ playlists, format = null }: { playlists: StudioPlaylist[]; format?: PlaylistFormat | null }) {
  const [filters, setFilters] = useState<Filter[]>([]);
  const found = playlists.filter((p) => passes(p, KINDS, filters));
  const { shown, pager } = usePages(found);
  if (!playlists.length) {
    const [icon, title, text] = EMPTY[format ?? "playlist"];
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name={icon} size={96} className="text-muted" />
        <p className="mt-6 text-base">{title}</p>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
    );
  }
  return (
    <>
      <FilterBar kinds={KINDS} filters={filters} onChange={setFilters} />
      <div className="-mx-8 overflow-x-auto">
        <table className="w-full min-w-[800px] table-fixed border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-y border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">{format ? TYPES[format] : "Playlist"}</th>
              <th className="w-32 pl-3 font-medium">Type</th>
              <th className="w-32 pl-3 font-medium">Visibility</th>
              <th className="w-36 pl-3 font-medium">Last updated</th>
              <th className="w-36 pr-8 pl-3 text-right font-medium">Video count</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const base = `/studio/playlist/${p.id}`;
              const { icon, label } = VIS[p.visibility];
              return (
                <tr key={p.id} className="group h-[92px] border-b border-studio-border align-top hover:bg-chip/50">
                  <td className="py-3 pr-4 pl-8">
                    <div className="flex gap-4">
                      <Link href={`${base}/edit`} className={`relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg ${p.image ? "" : "bg-black"}`}>
                        {(p.image ?? p.thumbnail) && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={(p.image ?? p.thumbnail)!} alt="" className={`size-full ${p.image ? "object-contain" : "object-cover"}`} />
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`${base}/edit`} className="line-clamp-1 hover:underline">
                          {p.title}
                        </Link>
                        <p className="line-clamp-2 text-xs text-muted group-hover:hidden group-has-[[role=menu]:popover-open]:hidden group-has-[a:focus-visible]:hidden">{p.description || "Add description"}</p>
                        <div className="-ml-2 hidden items-center group-hover:flex group-has-[[role=menu]:popover-open]:flex group-has-[a:focus-visible]:flex">
                          {(
                            [
                              ["edit", "Details", `${base}/edit`],
                              ["content", "Videos", `${base}/videos`],
                              ["barChart", "Insights", `${base}/analytics`],
                              ["playSmall", "View on YouTube", `/playlist?list=${p.id}`],
                            ] as [IconName, string, string][]
                          ).map(([name, text, href]) => (
                            <Link key={text} href={href} aria-label={text} title={text} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                              <Icon name={name} size={20} />
                            </Link>
                          ))}
                          <PlaylistOptions playlist={p} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="pt-3 pl-3">{p.format ? TYPES[p.format] : "Playlist"}</td>
                  <td className="pt-3 pl-3">
                    <span className="flex items-center gap-2">
                      <Icon name={icon} size={20} />
                      {label}
                    </span>
                  </td>
                  <td className="pt-3 pl-3">{formatDate(p.updatedAt)}</td>
                  <td className="pt-3 pr-8 pl-3 text-right">
                    {p.count}
                    {p.feed && <FeedStatus playlist={p} />}
                  </td>
                </tr>
              );
            })}
            {!found.length && (
              <tr>
                <td colSpan={5} className="py-16 text-center text-base text-muted">
                  No matching {format ?? "playlist"}s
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
