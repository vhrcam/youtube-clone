"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { PlaylistIcon } from "@/components/playlist/icons";
import { SORTS } from "@/components/playlist/labels";
import { toast } from "@/components/Toast";
import { reuploadPodcastEpisode } from "@/lib/actions/podcasts";
import { addStudioVideos, moveStudioVideo, removeStudioVideo, restoreStudioVideo } from "@/lib/actions/studioPlaylists";
import { formatDate, formatDuration } from "@/lib/format";
import type { PlaylistVideo, StudioPlaylist } from "@/lib/studioPlaylists";
import { useCan } from "../Access";
import ActionMenu from "../ActionMenu";
import { openUpload } from "../events";
import { primary } from "../styles";
import { VISIBILITY } from "../VisibilityPick";
import VideosDialog from "./VideosDialog";

export default function PlaylistVideos({ playlist, videos }: { playlist: StudioPlaylist; videos: PlaylistVideo[] }) {
  const canEdit = useCan("edit");
  const [order, setOrder] = useState(videos.map((v) => v.id));
  const [dragging, setDragging] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { id, format, sort } = playlist;
  const list = order.flatMap((key) => videos.find((v) => v.id === key) ?? []);
  const podcast = format === "podcast";
  const movable = canEdit && sort === "manual" && list.length > 1;

  const place = (video: string, at: number) => {
    const next = order.filter((v) => v !== video).toSpliced(at, 0, video);
    setOrder(next);
    return next;
  };
  const save = async (video: string, next: string[]) => {
    if (!(await moveStudioVideo(id, video, next[next.indexOf(video) + 1] ?? null).catch(() => false))) toast("Something went wrong");
  };
  const remove = async (video: PlaylistVideo) => {
    if (!(await removeStudioVideo(id, video.id).catch(() => false))) return toast("Something went wrong");
    toast(`Removed from ${playlist.title}`, { action: { label: "Undo", onClick: () => void restoreStudioVideo(id, video.id) } });
  };
  const reupload = async (video: PlaylistVideo) => {
    const { error } = await reuploadPodcastEpisode(video.id).catch(() => ({ error: "Something went wrong" }));
    toast(error ?? "Re-uploading from your RSS feed");
  };

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto text-[32px] leading-10 font-bold">{`${podcast ? "Podcast" : format ? "Course" : "Playlist"} videos`}</h1>
        {canEdit && (
          <ActionMenu label="Add videos" align="right" className={primary}>
            <MenuItem icon={<Icon name="upload" />} onClick={() => openUpload(undefined, id)}>
              {podcast ? "Upload videos" : "Upload new videos"}
            </MenuItem>
            <MenuItem icon={<Icon name="content" />} onClick={() => setAdding(true)}>
              {podcast ? "Add your existing videos" : "Choose existing videos"}
            </MenuItem>
          </ActionMenu>
        )}
      </div>
      {sort !== "manual" && list.length > 1 && (
        <p className="mt-4 text-sm text-muted">
          {`Sorted by ${SORTS.find(([key]) => key === sort)![1].toLowerCase()}. To put videos in your own order, set the default video order to Manual in `}
          <Link href={`/studio/playlist/${id}/edit`} className="text-blue">
            Details
          </Link>
          .
        </p>
      )}
      {list.length ? (
        <div className="-mx-8 mt-4 overflow-x-auto">
          <table className="w-full min-w-[800px] table-fixed border-collapse text-left text-sm">
            <thead>
              <tr className="h-12 border-y border-studio-border text-xs text-muted">
                <th className="w-14" />
                <th className="font-medium">Video</th>
                <th className="w-36 pl-3 font-medium">Visibility</th>
                <th className="w-36 pl-3 font-medium">Date</th>
                <th className="w-28 pr-8 pl-3 text-right font-medium">Views</th>
              </tr>
            </thead>
            <tbody>
              {list.map((v, i) => {
                const [icon, label] = VISIBILITY[v.visibility];
                const links = [
                  ["edit", "Details", `/studio/video/${v.id}/edit`],
                  ["barChart", "Insights", `/studio/video/${v.id}/analytics`],
                  ["playSmall", "View on YouTube", `/watch?v=${v.id}&list=${id}`],
                ] satisfies [IconName, string, string][];
                return (
                  <tr
                    key={v.id}
                    onDragOver={(e) => {
                      if (!dragging) return;
                      e.preventDefault();
                      if (dragging !== v.id) place(dragging, i);
                    }}
                    onDrop={(e) => e.preventDefault()}
                    className={`group h-[92px] border-b border-studio-border align-top hover:bg-chip/50 ${dragging === v.id ? "opacity-50" : ""}`}
                  >
                    <td className="pt-9 pl-7 text-muted">
                      {movable ? (
                        <span
                          draggable
                          aria-label={`Drag ${v.title} to reorder`}
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setDragImage(e.currentTarget.closest("tr")!, 20, 20);
                            setDragging(v.id);
                          }}
                          onDragEnd={() => {
                            setDragging(null);
                            void save(v.id, order);
                          }}
                          className="block size-5 cursor-grab"
                        >
                          <PlaylistIcon name="drag" className="size-5" />
                        </span>
                      ) : (
                        i + 1
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex gap-4">
                        <Link href={links[v.channel ? 2 : 0][2]} className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-lg bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={v.thumbnail} alt="" className={`size-full ${v.short ? "object-contain" : "object-cover"}`} />
                          {v.duration > 0 && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs font-medium text-white">{formatDuration(v.duration)}</span>}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={links[v.channel ? 2 : 0][2]} className="line-clamp-1 hover:underline">
                            {v.title}
                          </Link>
                          <p className="line-clamp-2 text-xs text-muted group-hover:hidden group-has-[[role=menu]:popover-open]:hidden group-has-[a:focus-visible]:hidden">{v.channel ?? (v.description || "Add description")}</p>
                          <div className="-ml-2 hidden items-center group-hover:flex group-has-[[role=menu]:popover-open]:flex group-has-[a:focus-visible]:flex">
                            {links.slice(v.channel ? 2 : 0).map(([name, text, href]) => (
                              <Link key={text} href={href} aria-label={text} title={text} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                                <Icon name={name} size={20} />
                              </Link>
                            ))}
                            {canEdit && (
                              <ActionMenu label="Options" trigger={<Icon name="more" />} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                                {movable && i > 0 && (
                                  <MenuItem icon={<PlaylistIcon name="top" />} onClick={() => void save(v.id, place(v.id, 0))}>
                                    Move to top
                                  </MenuItem>
                                )}
                                {movable && i < list.length - 1 && (
                                  <MenuItem icon={<PlaylistIcon name="bottom" />} onClick={() => void save(v.id, place(v.id, list.length - 1))}>
                                    Move to bottom
                                  </MenuItem>
                                )}
                                {v.episode && (v.status === "ready" || v.status === "failed") && (
                                  <MenuItem icon={<Icon name="rss" />} onClick={() => void reupload(v)}>
                                    Re-upload from RSS feed
                                  </MenuItem>
                                )}
                                <MenuItem icon={<Icon name="trash" />} onClick={() => void remove(v)}>
                                  Remove from playlist
                                </MenuItem>
                              </ActionMenu>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="pt-3 pl-3">
                      {v.status === "ready" ? (
                        <span className="flex items-center gap-2">
                          <Icon name={icon} size={20} />
                          {label}
                        </span>
                      ) : v.status === "failed" ? (
                        "Processing abandoned"
                      ) : (
                        "Processing ..."
                      )}
                    </td>
                    <td className="pt-3 pl-3">{v.published ? formatDate(v.published) : "–"}</td>
                    <td className="pt-3 pr-8 pl-3 text-right tabular-nums">{v.views.toLocaleString("en-US")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center py-24 text-center">
          <Icon name="content" size={96} className="text-muted" />
          <p className="mt-6 text-base">No videos yet</p>
          <p className="mt-1 text-sm text-muted">{format === "course" ? "Add at least 3 videos to your course." : `Add videos to your ${format ?? "playlist"} to see them here.`}</p>
        </div>
      )}
      {adding && (
        <VideosDialog
          has={order}
          anyone={!format}
          onClose={() => setAdding(false)}
          onAdd={async (added) => {
            const result: { error?: string } = await addStudioVideos(id, added.map((v) => v.id)).catch(() => ({ error: "Something went wrong" }));
            if (result.error) return toast(result.error);
            setAdding(false);
            toast(`Added to ${playlist.title}`);
          }}
        />
      )}
    </div>
  );
}
