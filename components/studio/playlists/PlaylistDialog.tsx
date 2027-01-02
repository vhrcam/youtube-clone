"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { SORTS } from "@/components/playlist/labels";
import { toast } from "@/components/Toast";
import { createStudioPlaylist, saveStudioPlaylist } from "@/lib/actions/studioPlaylists";
import type { PlaylistFormat, PlaylistSort, Visibility } from "@/lib/playlists";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import type { Picked } from "../customize/ImagePick";
import type { Video } from "../customize/SectionDialog";
import Select from "../Select";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { invalid, PodcastImage, TextFields, VISIBILITIES } from "./fields";
import VideosDialog from "./VideosDialog";

type Made = { id: string; title: string; visibility: Visibility };

export default function PlaylistDialog({ format = null, playlist, onClose, onDone }: { format?: PlaylistFormat | null; playlist?: StudioPlaylist; onClose: () => void; onDone?: (made: Made) => void }) {
  const router = useRouter();
  const [value, setValue] = useState({ title: playlist?.title ?? "", description: playlist?.description ?? "", visibility: playlist?.visibility ?? "public" });
  const [sort, setSort] = useState<PlaylistSort>("manual");
  const [image, setImage] = useState<Picked | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [picking, setPicking] = useState(false);
  const [pending, start] = useTransition();
  const kind = format ?? "playlist";
  const podcast = format === "podcast";

  const save = () =>
    start(async () => {
      const form = new FormData();
      form.set("details", JSON.stringify({ ...value, format, ...(sort !== "manual" && { sort }) }));
      form.set("videos", JSON.stringify(videos.map((v) => v.id)));
      if (image) form.set("image", image.file);
      const result = await (playlist ? saveStudioPlaylist(playlist.id, form) : createStudioPlaylist(form)).catch(() => ({ error: "Something went wrong" }));
      if ("error" in result) return toast(result.error);
      toast(playlist ? "Playlist set as podcast" : `${kind[0].toUpperCase()}${kind.slice(1)} created`);
      if (onDone) return onDone({ id: result.id, title: value.title.trim(), visibility: value.visibility });
      onClose();
      router.push(format ? `/studio/playlist/${result.id}/videos` : "/studio/content?tab=playlists");
    });

  return (
    <StudioDialog
      title={playlist ? "Set as podcast" : `Create a new ${kind}`}
      width={720}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" onClick={save} disabled={pending || invalid(value) || (podcast && !image && !playlist?.image)} className={primary}>
            {playlist ? "Done" : "Create"}
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <TextFields label={{ playlist: "Title", podcast: "Podcast title", course: "Course title" }[kind]} value={value} onChange={setValue} />
        <div className="flex gap-4 max-sm:flex-col">
          <Select
            label="Visibility"
            value={value.visibility}
            options={podcast && !playlist ? VISIBILITIES.filter(([key]) => key !== "unlisted") : VISIBILITIES}
            onChange={(visibility) => setValue({ ...value, visibility })}
            className="flex-1"
          />
          {!format && <Select label="Video order" value={sort} options={SORTS.filter(([key]) => key !== "votes")} onChange={setSort} className="flex-1" />}
        </div>
        {podcast && <PodcastImage url={image?.url ?? playlist?.image ?? null} onPick={setImage} />}
        {!format && (
          <div>
            {videos.map((v) => (
              <div key={v.id} className="flex items-center gap-3 py-1.5 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumbnail} alt="" className="h-9 w-16 shrink-0 rounded object-cover" />
                <span className="min-w-0 flex-1 truncate">{v.title}</span>
                <button type="button" aria-label={`Remove ${v.title}`} onClick={() => setVideos(videos.filter((x) => x !== v))} className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={20} />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setPicking(true)} className={`${secondary} ${videos.length ? "mt-3" : ""}`}>
              <Icon name="add" />
              Add videos
            </button>
          </div>
        )}
      </div>
      {picking && (
        <VideosDialog
          has={videos.map((v) => v.id)}
          anyone
          onClose={() => setPicking(false)}
          onAdd={(added) => {
            setVideos([...videos, ...added]);
            setPicking(false);
          }}
        />
      )}
    </StudioDialog>
  );
}
