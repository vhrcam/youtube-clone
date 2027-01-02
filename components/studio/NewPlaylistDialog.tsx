"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { textError } from "@/components/playlist/labels";
import { toast } from "@/components/Toast";
import { createStudioPlaylist } from "@/lib/actions/studio";
import { Box } from "./DetailsForm";
import Select from "./Select";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";

type Made = { id: string; title: string; visibility: "public" | "unlisted" | "private" };

export default function NewPlaylistDialog({ onClose, onCreated }: { onClose: () => void; onCreated?: (playlist: Made) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Made["visibility"]>("public");
  const [pending, start] = useTransition();
  const error = textError("title", title);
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
    <StudioDialog
      title="Create a new playlist"
      width={720}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" onClick={create} disabled={!title.trim() || error !== null || pending} className={primary}>
            Create
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <Box label="Title (required)" count={title.length} max={150} error={error} action={error && <span className="text-[#cc0000] dark:text-[#ff4e45]">{error}</span>}>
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
    </StudioDialog>
  );
}
