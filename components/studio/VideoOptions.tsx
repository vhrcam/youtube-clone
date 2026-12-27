"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { deleteVideo } from "@/lib/actions/studio";
import { formatDate, formatDuration, formatViews } from "@/lib/format";
import { useCan } from "./Access";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";

export type OptionsVideo = { id: string; title: string; thumbnail: string; duration: number; views: number; createdAt: number; publishedAt: number | null; scheduledAt: number | null; live: string | null; status: string; visibility: string };

export function useCanDelete() {
  const edit = useCan("edit");
  const manage = useCan("manage");
  return (v: OptionsVideo) => manage || (edit && !v.publishedAt && !v.scheduledAt && !v.live);
}

export function DeleteVideos({ videos, onClose, onDeleted }: { videos: OptionsVideo[]; onClose: () => void; onDeleted: () => void }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const one = videos.length === 1 ? videos[0] : null;
  const remove = async () => {
    setBusy(true);
    let error: string | undefined;
    for (const v of videos) {
      const result = await deleteVideo(v.id);
      if ("error" in result) error = result.error;
    }
    toast(error ?? (one ? "Video deleted" : `${videos.length} videos deleted`));
    onDeleted();
  };
  return (
    <StudioDialog
      title={one ? "Permanently delete this video?" : `Permanently delete ${videos.length} videos?`}
      width={600}
      onClose={onClose}
      actions={
        <>
          {one?.status === "ready" && !one.live && (
            <a href={`/api/studio/download?v=${one.id}`} download className={`${secondary} mr-auto`}>
              Download video
            </a>
          )}
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!sure || busy} onClick={remove} className={primary}>
            Delete forever
          </button>
        </>
      }
    >
      {one && (
        <div className="flex gap-4 rounded-lg bg-chip p-3">
          <span className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={one.thumbnail} alt="" className="size-full object-contain" />
            {one.duration > 0 && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs font-medium text-white">{formatDuration(one.duration)}</span>}
          </span>
          <div className="min-w-0 text-sm">
            <p className="line-clamp-2 font-medium">{one.title}</p>
            <p className="mt-1 text-xs text-muted">{one.publishedAt ? `Published ${formatDate(one.publishedAt)}` : `Uploaded ${formatDate(one.createdAt)}`}</p>
            <p className="text-xs text-muted">{formatViews(one.views)}</p>
          </div>
        </div>
      )}
      <label className={`flex cursor-pointer items-start gap-3 text-sm ${one ? "mt-5" : ""}`}>
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="mt-px size-[18px] shrink-0 accent-text" />
        I understand that deleting a video from YouTube is permanent, and cannot be undone.
      </label>
    </StudioDialog>
  );
}

export default function VideoOptions({ video, edit = false, side = "left", onDeleted }: { video: OptionsVideo; edit?: boolean; side?: "left" | "right"; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const canEdit = useCan("edit");
  const canDelete = useCanDelete();
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const run = (action: () => void) => () => {
    close();
    action();
  };
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Options" title="Options" onClick={() => setOpen(!open)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className={`top-9 w-max min-w-[200px] ${side === "left" ? "left-0" : "right-0"}`}>
          {edit && canEdit && (
            <MenuItem href={`/studio/video/${video.id}/edit`} icon={<Icon name="edit" />}>
              Edit title and description
            </MenuItem>
          )}
          <MenuItem
            icon={<Icon name="link" />}
            onClick={run(() => {
              navigator.clipboard?.writeText(`${location.origin}/watch?v=${video.id}`);
              toast("Link copied to clipboard");
            })}
          >
            Get shareable link
          </MenuItem>
          {canEdit && video.status === "ready" && (video.visibility === "public" || video.visibility === "unlisted") && video.duration >= 10 && (
            <MenuItem href={`/studio/content?tab=promotions&promote=${video.id}`} icon={<Icon name="trending" />}>
              Promote
            </MenuItem>
          )}
          {canEdit && video.status === "ready" && video.live !== "live" && video.live !== "upcoming" && (
            <MenuItem icon={<Icon name="download" />} href={`/api/studio/download?v=${video.id}`}>
              Download
            </MenuItem>
          )}
          {canDelete(video) && (
            <MenuItem icon={<Icon name="trash" />} onClick={run(() => setDeleting(true))}>
              Delete forever
            </MenuItem>
          )}
        </MenuPanel>
      )}
      {deleting && <DeleteVideos videos={[video]} onClose={() => setDeleting(false)} onDeleted={onDeleted} />}
    </div>
  );
}
