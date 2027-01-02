"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { TOO_LONG } from "@/lib/featureTypes";
import { formatDate, formatDuration, formatPrice } from "@/lib/format";
import { noticesFor } from "@/lib/notices";
import type { StudioVideo } from "@/lib/studio";
import { useCan } from "./Access";
import BulkBar from "./BulkBar";
import { openUpload } from "./events";
import FilterBar, { type Filter, type FilterKind, passes } from "./FilterBar";
import Notices from "./Notices";
import usePages from "./Pager";
import { primary } from "./styles";
import useSort from "./useSort";
import VideoOptions, { DeleteVideos, useCanDelete } from "./VideoOptions";
import { VISIBILITY } from "./VisibilityPick";

const TWO_DAYS = 2 * 86400000;

const removed = (v: StudioVideo) => v.copyright === "removed" || v.copyright === "blocked";
const claimed = (v: StudioVideo) => v.copyright === "claimed" || v.copyright === "claim_blocked";

const kindsFor = (now: number, partner: boolean, ads: boolean): FilterKind<StudioVideo>[] => [
  {
    key: "visibility",
    label: "Visibility",
    options: Object.entries({ public: "Public", unlisted: "Unlisted", private: "Private", ...(partner ? { members: "Members only" } : {}), scheduled: "Scheduled", removed: "Removed" }),
    get: (v) => [removed(v) ? "removed" : !v.scheduledAt && v.visibility, Boolean(v.scheduledAt || v.liveAt || (v.premiereAt && v.premiereAt > now)) && "scheduled"],
  },
  ...(ads ? [{ key: "monetization", label: "Monetization", options: Object.entries({ on: "On", limited: "Limited", off: "Off" }), get: (v: StudioVideo) => v.ads }] : []),
  {
    key: "restrictions",
    label: "Restrictions",
    options: Object.entries({ copyright: "Copyright", kids: "Made for kids", age: "Age restriction" }),
    get: (v) => [v.copyright && !claimed(v) && "copyright", v.madeForKids && "kids", v.ageRestricted && "age"],
  },
  { key: "claims", label: "Claims", flag: true, get: claimed },
  { key: "title", label: "Title", get: (v) => v.title },
  { key: "description", label: "Description", get: (v) => v.description },
  { key: "views", label: "Views", number: true, get: (v) => v.views },
];

function dateFor(v: StudioVideo, now: number): [number, string] {
  if (v.scheduledAt) return [v.scheduledAt, "Scheduled"];
  if (v.liveAt) return [v.liveAt, "Scheduled"];
  if (v.premiereAt && v.premiereAt > now) return [v.premiereAt, "Premieres"];
  if (v.premiereAt) return [v.publishedAt ?? v.premiereAt, "Premiered"];
  if (v.live === "upcoming") return [v.createdAt, "Created"];
  if (v.live === "live") return [v.publishedAt ?? v.createdAt, "Live now"];
  if (v.live === "ended") return [v.publishedAt ?? v.createdAt, "Streamed"];
  return v.publishedAt ? [v.publishedAt, "Published"] : [v.createdAt, "Uploaded"];
}

function Open({ video, draft, className, children }: { video: StudioVideo; draft: boolean; className: string; children: React.ReactNode }) {
  if (draft)
    return (
      <button type="button" onClick={() => openUpload(video.id)} className={className}>
        {children}
      </button>
    );
  return (
    <Link href={video.room ?? `/studio/video/${video.id}/edit`} className={className}>
      {children}
    </Link>
  );
}

function Revenue({ video, cents, now }: { video: StudioVideo; cents: number | undefined; now: number }) {
  if (video.publishedAt && now - video.publishedAt < TWO_DAYS) {
    return (
      <span title="Estimated revenue is still being calculated" className="inline-block text-muted">
        <Icon name="watchLater" size={20} />
      </span>
    );
  }
  return cents ? formatPrice(cents / 100, "USD") : "–";
}

export default function ContentTable({ videos: all, now, live = false, partner = false, ads = false, revenue }: { videos: StudioVideo[]; now: number; live?: boolean; partner?: boolean; ads?: boolean; revenue: Record<string, number> | null }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const canDelete = useCanDelete();
  const [filters, setFilters] = useState<Filter[]>([]);
  const { by, sign, heading } = useSort<"date" | "views">("date");
  const [confirm, setConfirm] = useState<StudioVideo[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const kinds = kindsFor(now, partner, ads);
  const rank = (v: StudioVideo) => (by === "views" ? v.views : dateFor(v, now)[0]);
  const videos = all.filter((v) => passes(v, kinds, filters)).sort((a, b) => (rank(b) - rank(a)) * sign);
  const { shown, pager } = usePages(videos);
  const chosen = videos.filter((v) => selected.has(v.id));
  const busy = all.some((v) => v.status === "uploading" || v.status === "processing");
  const clear = () => setSelected(new Set());
  const saved = () => {
    clear();
    router.refresh();
  };
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  };

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [busy, router]);

  if (!all.length) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="content" size={96} className="text-muted" />
        <p className="mt-6 text-base">No content available</p>
        {!canEdit ? null : live ? (
          <Link href="/studio/live" className={`${primary} mt-6`}>
            Go live
          </Link>
        ) : (
          <button onClick={() => openUpload()} className={`${primary} mt-6`}>
            Upload videos
          </button>
        )}
      </div>
    );
  }

  const right = "pt-3 pl-3 text-right align-top";

  return (
    <>
      {chosen.length > 0 ? (
        <BulkBar ids={chosen.map((v) => v.id)} partner={ads} canDelete={chosen.every(canDelete)} onDelete={() => setConfirm(chosen)} onClear={clear} onSaved={saved} />
      ) : (
        <FilterBar
          kinds={kinds}
          filters={filters}
          onChange={(f) => {
            setFilters(f);
            clear();
          }}
        />
      )}
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className={`w-full ${revenue ? "min-w-[1060px]" : "min-w-[960px]"} border-collapse text-left text-sm`}>
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className={canEdit ? "w-16 pl-8" : "w-8"}>
                {canEdit && (
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={shown.length > 0 && shown.every((v) => selected.has(v.id))}
                    onChange={(e) => setSelected(e.target.checked ? new Set(shown.map((v) => v.id)) : new Set())}
                    className="size-[18px] accent-text"
                  />
                )}
              </th>
              <th className="font-medium">Video</th>
              <th className="w-[136px] pl-3 font-medium">Notices</th>
              <th className="w-[116px] pl-3 font-medium">Visibility</th>
              <th className="w-[108px] pl-3">{heading("date", "Date")}</th>
              <th className="w-[88px] pl-3 text-right">{heading("views", "Views")}</th>
              {revenue && <th className="w-[88px] pl-3 text-right font-medium">Estimated revenue</th>}
              <th className="w-[84px] pl-3 text-right font-medium">Comments</th>
              <th className="w-[142px] pr-8 pl-3 text-right font-medium">Likes (vs. dislikes)</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((v) => {
              const vis = VISIBILITY[removed(v) ? "removed" : v.scheduledAt ? "scheduled" : v.visibility];
              const total = v.likes + v.dislikes;
              const processing = v.status === "uploading" || v.status === "processing";
              const draft = v.draft && canEdit;
              const [date, what] = dateFor(v, now);
              return (
                <tr key={v.id} className="group h-[104px] border-b border-studio-border hover:bg-chip/50">
                  <td className="pl-8 align-top">
                    {canEdit && <input type="checkbox" aria-label={`Select ${v.title}`} checked={selected.has(v.id)} onChange={() => toggle(v.id)} className="mt-[18px] size-[18px] accent-text" />}
                  </td>
                  <td className="py-3">
                    <div className="flex gap-4">
                      <Open video={v} draft={draft} className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg bg-black">
                        {!processing && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.thumbnail} alt="" className={`size-full ${v.isShort ? "object-contain" : "object-cover"}`} />
                        )}
                        {v.live === "live" ? (
                          <span className="absolute right-1 bottom-1 rounded px-1 text-xs font-medium text-white [background:rgba(225,0,45,0.9)]">LIVE</span>
                        ) : v.live === "upcoming" ? (
                          <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-xs font-medium text-white">UPCOMING</span>
                        ) : (
                          v.duration > 0 && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs font-medium text-white">{formatDuration(v.duration)}</span>
                        )}
                      </Open>
                      <div className="min-w-0 flex-1">
                        <Open video={v} draft={draft} className="line-clamp-1 text-left text-sm hover:underline">
                          {v.title}
                        </Open>
                        <div className="text-xs text-muted group-hover:hidden group-has-[[role=dialog]]:hidden group-has-[[role=menu]:popover-open]:hidden">
                          {processing ? (
                            <p>{v.status === "uploading" ? "Uploading ..." : `Processing ${Math.round(v.progress)}% ...`}</p>
                          ) : v.status === "failed" ? (
                            <p className="text-[#cc0000] dark:text-[#ff4e45]">{v.error === TOO_LONG ? `Processing abandoned: ${TOO_LONG}` : "Processing abandoned"}</p>
                          ) : (
                            <p className="line-clamp-2">{v.description || "Add description"}</p>
                          )}
                        </div>
                        <div className="-ml-2 hidden items-center group-hover:flex group-has-[[role=dialog]]:flex group-has-[[role=menu]:popover-open]:flex">
                          {(
                            [
                              ["edit", "Details", `/studio/video/${v.id}/edit`],
                              ["barChart", "Insights", `/studio/video/${v.id}/analytics`],
                              ["comment", "Comments", `/studio/comments?video=${v.id}`],
                              ["playSmall", "View on YouTube", v.isShort ? `/shorts/${v.id}` : `/watch?v=${v.id}`],
                            ] as [IconName, string, string][]
                          )
                            .slice(v.draft ? 3 : 0)
                            .map(([icon, label, href]) => (
                              <Link key={label} href={href} aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                                <Icon name={icon} size={20} />
                              </Link>
                            ))}
                          <VideoOptions video={v} edit={!v.draft} onDeleted={() => router.refresh()} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="pt-3 pl-3 align-top">
                    <Notices notices={noticesFor(v, ads)} checking={processing} />
                  </td>
                  <td className="pt-3 pl-3 align-top">
                    {v.draft ? (
                      <>
                        <span className="flex items-center gap-2">
                          <Icon name="draft" size={20} />
                          Draft
                        </span>
                        {canEdit && (
                          <button type="button" onClick={() => openUpload(v.id)} className="mt-2 flex h-8 items-center rounded-full bg-chip px-3 font-medium whitespace-nowrap hover:bg-chip-hover">
                            Edit draft
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="flex items-center gap-2">
                          <Icon name={vis[0]} size={20} />
                          {vis[1]}
                        </span>
                        {v.publicAt && <span className="mt-1 block text-xs text-muted">Public on {formatDate(v.publicAt)}</span>}
                      </>
                    )}
                  </td>
                  <td className="pt-3 pl-3 align-top">
                    {formatDate(date)}
                    <p className="text-xs text-muted">{what}</p>
                  </td>
                  <td className={right}>{v.views.toLocaleString("en-US")}</td>
                  {revenue && (
                    <td className={right}>
                      <Revenue video={v} cents={revenue[v.id]} now={now} />
                    </td>
                  )}
                  <td className={right}>
                    {v.comments ? (
                      <Link href={`/studio/comments?video=${v.id}`} className="hover:underline">
                        {v.comments.toLocaleString("en-US")}
                      </Link>
                    ) : (
                      "0"
                    )}
                  </td>
                  <td className={`${right} pr-8`}>
                    {total ? (
                      <>
                        {((v.likes / total) * 100).toFixed(1)}%
                        <p className="text-xs text-muted">{v.likes.toLocaleString("en-US")} likes</p>
                        <div className="mt-1 ml-auto h-0.5 w-24 bg-studio-border">
                          <div className="h-full bg-muted" style={{ width: `${(v.likes / total) * 100}%` }} />
                        </div>
                      </>
                    ) : (
                      "–"
                    )}
                  </td>
                </tr>
              );
            })}
            {!videos.length && (
              <tr>
                <td colSpan={9} className="py-16 text-center text-base text-muted">
                  No content matches your filters
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pager}
      {confirm && (
        <DeleteVideos
          videos={confirm}
          onClose={() => setConfirm(null)}
          onDeleted={() => {
            setConfirm(null);
            saved();
          }}
        />
      )}
    </>
  );
}
