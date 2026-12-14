"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { deleteVideo } from "@/lib/actions/studio";
import { formatDate, formatDuration } from "@/lib/format";
import type { StudioVideo } from "@/lib/studio";
import { openUpload } from "./events";

const VISIBILITY: Record<string, [IconName, string]> = {
  public: ["public", "Public"],
  unlisted: ["unlisted", "Unlisted"],
  private: ["lock", "Private"],
  scheduled: ["scheduled", "Scheduled"],
};

function Options({ video, onDelete }: { video: StudioVideo; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative">
      <button aria-label="Options" title="Options" onClick={() => setOpen(!open)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-9 left-0 w-max min-w-[200px]">
          <MenuItem href={`/studio/video/${video.id}/edit`} icon={<Icon name="edit" />}>
            Edit title and description
          </MenuItem>
          <MenuItem
            icon={<Icon name="copy" />}
            onClick={() => {
              close();
              navigator.clipboard?.writeText(`${location.origin}/watch?v=${video.id}`);
              toast("Link copied to clipboard");
            }}
          >
            Get shareable link
          </MenuItem>
          <MenuItem
            icon={<Icon name="trash" />}
            onClick={() => {
              close();
              onDelete();
            }}
          >
            Delete forever
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

export default function ContentTable({ videos }: { videos: StudioVideo[] }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<StudioVideo | null>(null);
  const [checked, setChecked] = useState(false);
  const busy = videos.some((v) => v.status === "uploading" || v.status === "processing");

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [busy, router]);

  if (!videos.length) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="content" size={96} className="text-muted" />
        <p className="mt-6 text-[15px]">No content available</p>
        <button onClick={openUpload} className="mt-6 h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
          Upload videos
        </button>
      </div>
    );
  }

  return (
    <>
      <table className="w-full min-w-[1000px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="h-12 border-b border-studio-border text-xs text-muted">
            <th className="w-12 pl-4">
              <input type="checkbox" aria-label="Select all" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="size-4 accent-text" />
            </th>
            <th className="font-medium">Video</th>
            <th className="w-32 font-medium">Visibility</th>
            <th className="w-32 font-medium">Restrictions</th>
            <th className="w-32 font-medium">Date</th>
            <th className="w-20 text-right font-medium">Views</th>
            <th className="w-24 text-right font-medium">Comments</th>
            <th className="w-40 pr-6 text-right font-medium">Likes (vs. dislikes)</th>
          </tr>
        </thead>
        <tbody>
          {videos.map((v) => {
            const vis = VISIBILITY[v.scheduledAt ? "scheduled" : v.visibility];
            const total = v.likes + v.dislikes;
            const processing = v.status === "uploading" || v.status === "processing";
            return (
              <tr key={v.id} className="group h-[104px] border-b border-studio-border hover:bg-studio-bg">
                <td className="pl-4 align-top">
                  <input type="checkbox" aria-label={`Select ${v.title}`} checked={checked} readOnly className="mt-5 size-4 accent-text" />
                </td>
                <td className="py-3">
                  <div className="flex gap-4">
                    <Link href={`/studio/video/${v.id}/edit`} className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black">
                      {v.status !== "uploading" && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={v.thumbnail} alt="" className={`size-full ${v.isShort ? "object-contain" : "object-cover"}`} />
                      )}
                      {v.duration > 0 && <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-xs text-white">{formatDuration(v.duration)}</span>}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/studio/video/${v.id}/edit`} className="line-clamp-1 text-[13px] hover:underline">
                        {v.title}
                      </Link>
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
                            ["barChart", "Analytics", `/studio/video/${v.id}/analytics`],
                            ["comment", "Comments", `/studio/comments?video=${v.id}`],
                            ["playSmall", "View on YouTube", v.isShort ? `/shorts/${v.id}` : `/watch?v=${v.id}`],
                          ] as [IconName, string, string][]
                        ).map(([icon, label, href]) => (
                          <Link key={label} href={href} aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                            <Icon name={icon} size={20} />
                          </Link>
                        ))}
                        <Options video={v} onDelete={() => setConfirm(v)} />
                      </div>
                    </div>
                  </div>
                </td>
                <td className="align-top">
                  <span className="mt-3 flex items-center gap-2">
                    <Icon name={vis[0]} size={18} className="text-muted" />
                    {vis[1]}
                  </span>
                </td>
                <td className="pt-3 align-top">{processing ? "–" : "None"}</td>
                <td className="pt-3 align-top">
                  {formatDate(v.scheduledAt ?? v.publishedAt ?? v.createdAt)}
                  <p className="text-xs text-muted">{v.scheduledAt ? "Scheduled" : v.publishedAt ? "Published" : "Uploaded"}</p>
                </td>
                <td className="pt-3 text-right align-top">{v.views.toLocaleString("en-US")}</td>
                <td className="pt-3 text-right align-top">{v.comments.toLocaleString("en-US")}</td>
                <td className="pt-3 pr-6 text-right align-top">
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
        </tbody>
      </table>
      {confirm && (
        <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={() => setConfirm(null)}>
          <div role="dialog" aria-label="Permanently delete this video?" className="w-[480px] max-w-full rounded-xl bg-studio-card p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-medium">Permanently delete this video?</h2>
            <p className="mt-3 text-[13px] text-muted">Deleting {confirm.title} is permanent and can&apos;t be undone.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirm(null)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                Cancel
              </button>
              <button
                onClick={async () => {
                  const v = confirm;
                  setConfirm(null);
                  await deleteVideo(v.id);
                  toast("Video deleted");
                  router.refresh();
                }}
                className="h-9 rounded-sm px-4 text-sm font-medium text-blue uppercase hover:bg-blue-hover"
              >
                Delete forever
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
