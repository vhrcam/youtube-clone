"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import type { CollabVideo } from "@/lib/collabs";
import { formatDate, formatDuration } from "@/lib/format";
import { useCan } from "./Access";
import { ManageDialog } from "./Collaboration";
import usePages from "./Pager";
import { secondary } from "./styles";

const VISIBILITY: Record<string, [IconName, string]> = {
  public: ["public", "Public"],
  unlisted: ["unlisted", "Unlisted"],
  private: ["lock", "Private"],
  members: ["community", "Members only"],
};

const open = (v: CollabVideo) => (v.visibility === "private" || v.visibility === "members" ? `/collab/${v.invite}` : v.isShort ? `/shorts/${v.id}` : `/watch?v=${v.id}`);

function Thumb({ video, className }: { video: CollabVideo; className: string }) {
  return (
    <Link href={open(video)} aria-label={video.title} className={`relative block aspect-video shrink-0 overflow-hidden rounded bg-black ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={video.thumbnail} alt="" className={`size-full ${video.isShort ? "object-contain" : "object-cover"}`} />
      <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-xs font-medium text-white">{formatDuration(video.duration)}</span>
    </Link>
  );
}

export function CollabShelf({ videos }: { videos: CollabVideo[] }) {
  return (
    <section className="border-b border-studio-border py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium">Collaborations</h2>
        <Link href="/studio/content?tab=collaborations" className={secondary}>
          View all
        </Link>
      </div>
      <div className="mt-2 flex gap-4 overflow-hidden">
        {videos.slice(0, 5).map((v) => (
          <div key={v.id} className="w-[200px] shrink-0">
            <Thumb video={v} className="w-full" />
            <p className="mt-2 line-clamp-2 text-sm">{v.title}</p>
            <p className="truncate text-xs text-muted">{v.owner.name}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function CollabTable({ videos }: { videos: CollabVideo[] }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [managing, setManaging] = useState<string | null>(null);
  const { shown, pager } = usePages(videos);
  if (!videos.length) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="community" size={96} className="text-muted" />
        <p className="mt-6 text-base">Videos you join as a collaborator show up here</p>
      </div>
    );
  }
  const icon = "flex size-9 items-center justify-center rounded-full hover:bg-hover";
  return (
    <>
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[800px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">Video</th>
              <th className="w-[180px] font-medium">Uploaded by</th>
              <th className="w-[124px] font-medium">Visibility</th>
              <th className="w-[124px] font-medium">Date</th>
              <th className="w-28 pr-8 text-right font-medium">Views</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((v) => (
              <tr key={v.id} className="group h-[104px] border-b border-studio-border hover:bg-chip/50">
                <td className="py-3 pl-8">
                  <div className="flex gap-4">
                    <Thumb video={v} className="w-[120px]" />
                    <div className="min-w-0 flex-1">
                      <Link href={open(v)} className="line-clamp-1 hover:underline">
                        {v.title}
                      </Link>
                      <div className="-ml-2 flex opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                        {canEdit && (
                          <button onClick={() => setManaging(v.id)} aria-label="Manage collaboration" title="Manage collaboration" className={icon}>
                            <Icon name="community" size={20} />
                          </button>
                        )}
                        {v.analytics && (
                          <Link href={`/studio/video/${v.id}/analytics`} aria-label="Insights" title="Insights" className={icon}>
                            <Icon name="barChart" size={20} />
                          </Link>
                        )}
                        <Link href={open(v)} aria-label="View on YouTube" title="View on YouTube" className={icon}>
                          <Icon name="playSmall" size={20} />
                        </Link>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="pt-3 pr-4 align-top">
                  <Link href={`/@${v.owner.handle}`} className="hover:underline">
                    {v.owner.name}
                  </Link>
                </td>
                <td className="pt-3 align-top">
                  <span className="flex items-center gap-2">
                    <Icon name={VISIBILITY[v.visibility][0]} size={20} />
                    {VISIBILITY[v.visibility][1]}
                  </span>
                </td>
                <td className="pt-3 align-top">{v.publishedAt ? formatDate(v.publishedAt) : "–"}</td>
                <td className="pt-3 pr-8 text-right align-top">{v.views.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
      {managing && <ManageDialog videoId={managing} onChange={() => router.refresh()} onClose={() => setManaging(null)} />}
    </>
  );
}
