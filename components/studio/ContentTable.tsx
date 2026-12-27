"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { bulkVisibility } from "@/lib/actions/bulk";
import { bulkAds } from "@/lib/actions/monetization";
import { formatDate, formatDuration } from "@/lib/format";
import type { StudioVideo } from "@/lib/studio";
import { useCan } from "./Access";
import ContentFilters, { matches, type Filter } from "./ContentFilters";
import { openUpload } from "./events";
import { AdsStatus } from "./Monetization";
import { primary } from "./styles";
import VideoOptions, { DeleteVideos, useCanDelete } from "./VideoOptions";
import { VISIBILITY } from "./VisibilityPick";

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

export default function ContentTable({ videos: all, now, live = false, partner = false }: { videos: StudioVideo[]; now: number; live?: boolean; partner?: boolean }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const canDelete = useCanDelete();
  const [filters, setFilters] = useState<Filter[]>([]);
  const videos = all.filter((v) => filters.every((f) => matches(v, f, now)));
  const [confirm, setConfirm] = useState<StudioVideo[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editOpen, setEditOpen] = useState(false);
  const closeEdit = useCallback(() => setEditOpen(false), [setEditOpen]);
  const editRef = useDismiss<HTMLDivElement>(editOpen, closeEdit);
  const toggle = (id: string) => setSelected((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const chosen = videos.filter((v) => selected.has(v.id));
  const busy = all.some((v) => v.status === "uploading" || v.status === "processing");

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

  return (
    <>
      {selected.size === 0 && (
        <ContentFilters
          partner={partner}
          filters={filters}
          onChange={(f) => {
            setFilters(f);
            setSelected(new Set());
          }}
        />
      )}
      {selected.size > 0 && (
        <div className="flex h-12 items-center gap-4 bg-[#1f1f1f] px-4 text-sm text-white dark:bg-[#3f3f3f]">
          <span className="font-medium">{selected.size} selected</span>
          <div ref={editRef} className="relative">
            <button onClick={() => setEditOpen(!editOpen)} className="flex h-8 items-center gap-1 rounded-sm px-2 font-medium uppercase hover:bg-white/10">
              Edit
              <Icon name="chevronDown" size={18} />
            </button>
            {editOpen && (
              <MenuPanel className="top-9 left-0 w-max min-w-[180px] text-text">
                {(["public", "unlisted", "private"] as const).map((vis) => (
                  <MenuItem
                    key={vis}
                    icon={<Icon name={VISIBILITY[vis][0]} />}
                    onClick={async () => {
                      closeEdit();
                      await bulkVisibility([...selected], vis);
                      toast(`${selected.size} video${selected.size === 1 ? "" : "s"} set to ${VISIBILITY[vis][1].toLowerCase()}`);
                      setSelected(new Set());
                      router.refresh();
                    }}
                  >
                    Make {VISIBILITY[vis][1].toLowerCase()}
                  </MenuItem>
                ))}
                {partner &&
                  [true, false].map((on) => (
                    <MenuItem
                      key={String(on)}
                      icon={<Icon name="purchases" />}
                      onClick={async () => {
                        closeEdit();
                        await bulkAds([...selected], on);
                        toast(`Monetization turned ${on ? "on" : "off"} for ${selected.size} video${selected.size === 1 ? "" : "s"}`);
                        setSelected(new Set());
                        router.refresh();
                      }}
                    >
                      Turn {on ? "on" : "off"} monetization
                    </MenuItem>
                  ))}
              </MenuPanel>
            )}
          </div>
          {chosen.every(canDelete) && (
            <button onClick={() => setConfirm(chosen)} className="h-8 rounded-sm px-2 font-medium uppercase hover:bg-white/10">
              Delete forever
            </button>
          )}
          <button aria-label="Clear selection" onClick={() => setSelected(new Set())} className="ml-auto flex size-8 items-center justify-center rounded-full hover:bg-white/10">
            <Icon name="close" />
          </button>
        </div>
      )}
      <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
        <thead>
          <tr className="h-12 border-b border-studio-border text-xs text-muted">
            <th className={canEdit ? "w-12 pl-4" : "w-4"}>
              {canEdit && (
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={selected.size > 0 && selected.size === videos.length}
                  onChange={(e) => setSelected(e.target.checked ? new Set(videos.map((v) => v.id)) : new Set())}
                  className="size-4 accent-text"
                />
              )}
            </th>
            <th className="font-medium">Video</th>
            <th className="w-[124px] pl-2 font-medium">Visibility</th>
            {partner && <th className="w-[104px] font-medium">Monetization</th>}
            <th className="w-[104px] font-medium">Restrictions</th>
            <th className="w-[104px] font-medium">Date</th>
            <th className="w-20 text-right font-medium">Views</th>
            <th className="w-20 text-right font-medium">Comments</th>
            <th className="w-36 pr-4 text-right font-medium">Likes (vs. dislikes)</th>
          </tr>
        </thead>
        <tbody>
          {videos.map((v) => {
            const vis = VISIBILITY[v.scheduledAt ? "scheduled" : v.visibility];
            const total = v.likes + v.dislikes;
            const processing = v.status === "uploading" || v.status === "processing";
            return (
              <tr key={v.id} className="group h-[104px] border-b border-studio-border hover:bg-chip/50">
                <td className="pl-4 align-top">
                  {canEdit && <input type="checkbox" aria-label={`Select ${v.title}`} checked={selected.has(v.id)} onChange={() => toggle(v.id)} className="mt-5 size-4 accent-text" />}
                </td>
                <td className="py-3">
                  <div className="flex gap-4">
                    <Open video={v} draft={v.draft && canEdit} className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black">
                      {!processing && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={v.thumbnail} alt="" className={`size-full ${v.isShort ? "object-contain" : "object-cover"}`} />
                      )}
                      {v.live === "live" ? (
                        <span className="absolute right-1 bottom-1 rounded-sm px-1 text-xs font-medium text-white [background:rgba(225,0,45,0.9)]">LIVE</span>
                      ) : v.live === "upcoming" ? (
                        <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-xs font-medium text-white">UPCOMING</span>
                      ) : (
                        v.duration > 0 && <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-xs text-white">{formatDuration(v.duration)}</span>
                      )}
                    </Open>
                    <div className="min-w-0 flex-1">
                      <Open video={v} draft={v.draft && canEdit} className="line-clamp-1 text-left text-sm hover:underline">
                        {v.title}
                      </Open>
                      <div className="text-xs text-muted group-hover:hidden">
                        {processing ? (
                          <p>{v.status === "uploading" ? "Uploading ..." : `Processing ${Math.round(v.progress)}% ...`}</p>
                        ) : v.status === "failed" ? (
                          <p className="text-[#cc0000]">Processing abandoned</p>
                        ) : (
                          <p className="line-clamp-2">{v.description || "Add description"}</p>
                        )}
                      </div>
                      <div className="-ml-2 hidden items-center group-hover:flex">
                        {(
                          [
                            ["edit", "Details", `/studio/video/${v.id}/edit`],
                            ["barChart", "Insights", `/studio/video/${v.id}/analytics`],
                            ["comment", "Comments", `/studio/comments?video=${v.id}`],
                            ["playSmall", "View on YouTube", v.isShort ? `/shorts/${v.id}` : `/watch?v=${v.id}`],
                          ] as [IconName, string, string][]
                        ).slice(v.draft ? 3 : 0).map(([icon, label, href]) => (
                          <Link key={label} href={href} aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                            <Icon name={icon} size={20} />
                          </Link>
                        ))}
                        <VideoOptions video={v} edit={!v.draft} onDeleted={() => router.refresh()} />
                      </div>
                    </div>
                  </div>
                </td>
                <td className="pl-2 align-top">
                  {v.draft ? (
                    <span className="mt-3 block">
                      Draft
                      {canEdit && (
                        <button type="button" onClick={() => openUpload(v.id)} className="mt-2 flex h-8 items-center rounded-full bg-chip px-3 font-medium whitespace-nowrap hover:bg-chip-hover">
                          Edit draft
                        </button>
                      )}
                    </span>
                  ) : (
                    <span className="mt-3 flex items-center gap-2">
                      <Icon name={vis[0]} size={18} className="text-muted" />
                      {vis[1]}
                    </span>
                  )}
                </td>
                {partner && (
                  <td className="align-top">
                    <Link href={`/studio/video/${v.id}/monetization`} className="mt-3 flex w-fit hover:underline">
                      <AdsStatus state={v.ads} />
                    </Link>
                  </td>
                )}
                <td className="pt-3 align-top">
                  {processing ? "–" : v.copyright ? (
                    <span title={v.copyright === "removed" ? "Removed because of a copyright removal request" : "A copyright removal request will take this video down in 7 days"}>
                      Copyright
                      <span className="block text-xs text-muted">{v.copyright === "removed" ? "Video removed" : "Removal scheduled"}</span>
                    </span>
                  ) : v.madeForKids || v.ageRestricted ? (
                    [v.madeForKids && "Made for kids", v.ageRestricted && "Age restriction"].filter(Boolean).map((r) => <span key={String(r)} className="block">{r}</span>)
                  ) : (
                    "None"
                  )}
                </td>
                <td className="pt-3 align-top">
                  {formatDate(dateFor(v, now)[0])}
                  <p className="text-xs text-muted">{dateFor(v, now)[1]}</p>
                </td>
                <td className="pt-3 text-right align-top">{v.views.toLocaleString("en-US")}</td>
                <td className="pt-3 text-right align-top">{v.comments.toLocaleString("en-US")}</td>
                <td className="pt-3 pr-4 text-right align-top">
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
              <td colSpan={partner ? 9 : 8} className="py-16 text-center text-base text-muted">
                No content matches your filters
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {confirm && (
        <DeleteVideos
          videos={confirm}
          onClose={() => setConfirm(null)}
          onDeleted={() => {
            setConfirm(null);
            setSelected(new Set());
            router.refresh();
          }}
        />
      )}
    </>
  );
}
