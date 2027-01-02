"use client";

import { useEffect, useState } from "react";
import { studioUploads } from "@/lib/actions/studioPlaylists";
import { type Video, VideoDialog } from "../customize/SectionDialog";
import { primary, secondary } from "../styles";

export default function VideosDialog({ has, anyone, onClose, onAdd }: { has: string[]; anyone: boolean; onClose: () => void; onAdd: (videos: Video[]) => void }) {
  const [own, setOwn] = useState<Video[] | null>(null);
  const [picked, setPicked] = useState<Video[]>([]);
  useEffect(() => {
    studioUploads().then(setOwn, () => setOwn([]));
  }, []);
  return (
    <VideoDialog
      title="Add videos"
      videos={own ?? []}
      empty={own ? "Upload a video to add it here" : ""}
      anyone={anyone}
      has={has}
      picked={picked.map((v) => v.id)}
      onClose={onClose}
      onPick={(video) => setPicked(picked.some((v) => v.id === video.id) ? picked.filter((v) => v.id !== video.id) : [...picked, video])}
      actions={
        <>
          {picked.length > 0 && <span className="mr-auto self-center text-sm text-muted">{picked.length} selected</span>}
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!picked.length} onClick={() => onAdd(picked)} className={primary}>
            Add
          </button>
        </>
      }
    />
  );
}
