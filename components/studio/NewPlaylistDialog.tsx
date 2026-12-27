"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { createStudioPlaylist } from "@/lib/actions/studio";
import { Box } from "./DetailsForm";
import Select from "./Select";
import { primary, secondary } from "./styles";

type Made = { id: string; title: string; visibility: "public" | "unlisted" | "private" };

export default function NewPlaylistDialog({ onClose, onCreated }: { onClose: () => void; onCreated?: (playlist: Made) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Made["visibility"]>("public");
  const [pending, start] = useTransition();
  const create = () =>
    start(async () => {
      const res = await createStudioPlaylist(title, description, visibility);
      if (res.error) return toast(res.error);
      toast("Playlist created");
      if (onCreated && res.id) return onCreated({ id: res.id, title: title.trim(), visibility });
      onClose();
      router.push("/studio/content?tab=playlists");
      router.refresh();
    });
  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Create a new playlist" className="flex w-[min(720px,100%)] flex-col rounded-2xl bg-studio-card shadow-xl">
        <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
          <h2 className="text-xl font-medium">Create a new playlist</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="flex flex-col gap-6 px-6 py-6">
          <Box label="Title (required)" count={title.length} max={150}>
            <input autoFocus value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} placeholder="Add title" className="mt-1 w-full bg-transparent text-base outline-none placeholder:text-muted" />
          </Box>
          <Box label="Description" count={description.length} max={5000}>
            <textarea value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} placeholder="Add description" rows={4} className="mt-1 w-full resize-none bg-transparent text-base outline-none placeholder:text-muted" />
          </Box>
          <Select
            label="Visibility"
            value={visibility}
            options={[
              ["public", "Public"],
              ["unlisted", "Unlisted"],
              ["private", "Private"],
            ]}
            onChange={setVisibility}
          />
        </div>
        <div className="flex justify-end gap-2 border-t border-studio-border px-6 py-3">
          <button onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button onClick={create} disabled={!title.trim() || pending} className={primary}>
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
