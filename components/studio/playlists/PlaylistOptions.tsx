"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { deleteStudioPlaylist, setPlaylistFormat } from "@/lib/actions/studioPlaylists";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import { useCan } from "../Access";
import ActionMenu from "../ActionMenu";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { useGate } from "../useGate";
import PlaylistDialog from "./PlaylistDialog";

type Task = "podcast" | "course" | "playlist" | "delete";

const KEPT = "The playlist and its videos stay on your channel.";

export function PlaylistTask({ playlist, task, onClose, onDone }: { playlist: StudioPlaylist; task: Task; onClose: () => void; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const { id, format, title } = playlist;
  const finish = () => {
    onClose();
    onDone?.();
  };
  if (task === "podcast") return <PlaylistDialog format="podcast" playlist={playlist} onClose={onClose} onDone={finish} />;

  const ask = {
    course: {
      title: "Set as course?",
      text: "Courses need at least 3 videos. They can't repeat videos, include videos from other channels or contain age-restricted content.",
      done: "Playlist set as course",
    },
    playlist:
      format === "podcast"
        ? { title: "Remove podcast features?", text: `This will no longer be shown as a podcast on YouTube. ${KEPT}`, done: "Podcast features removed" }
        : { title: "Set as playlist?", text: `This will no longer be shown as a course on YouTube. ${KEPT}`, done: "Course set as playlist" },
    delete: { title: "Delete playlist", text: `Are you sure you want to delete ${title}? Deleting playlists is a permanent action and cannot be undone.`, done: "Playlist deleted" },
  }[task];

  const confirm = async () => {
    setBusy(true);
    const work: Promise<{ error?: string }> = task === "delete" ? deleteStudioPlaylist(id) : setPlaylistFormat(id, task === "course" ? "course" : null);
    const { error } = await work.catch(() => ({ error: "Something went wrong" }));
    setBusy(false);
    toast(error ?? ask.done);
    if (error) onClose();
    else finish();
  };

  return (
    <StudioDialog
      title={ask.title}
      width={480}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={confirm} className={primary}>
            {task === "delete" ? "Delete" : "Yes"}
          </button>
        </>
      }
    >
      <p className="text-sm">{ask.text}</p>
    </StudioDialog>
  );
}

export default function PlaylistOptions({ playlist, side = "left", onDeleted }: { playlist: StudioPlaylist; side?: "left" | "right"; onDeleted?: () => void }) {
  const canEdit = useCan("edit");
  const canPodcast = useGate("podcasts");
  const [task, setTask] = useState<Task | null>(null);
  const { id, format } = playlist;
  const path = `/playlist?list=${id}`;
  const choices: [Task, IconName, string][] = [
    ["podcast", "podcasts", "Set as podcast"],
    ["course", "courses", "Set as course"],
    ["playlist", "playlists", format === "podcast" ? "Remove podcast features" : "Set as playlist"],
    ["delete", "trash", "Delete playlist"],
  ];

  return (
    <>
      <ActionMenu label="Options" trigger={<Icon name="more" />} align={side} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
        <MenuItem icon={<Icon name="edit" />} onClick={() => window.open(path, "_blank")}>
          {canEdit ? "Edit on YouTube" : "View on YouTube"}
        </MenuItem>
        <MenuItem
          icon={<Icon name="link" />}
          onClick={() => {
            navigator.clipboard?.writeText(location.origin + path);
            toast("Link copied to clipboard");
          }}
        >
          Get shareable link
        </MenuItem>
        {canEdit &&
          choices
            .filter(([key]) => key !== (format ?? "playlist"))
            .map(([key, icon, label]) => (
              <MenuItem key={key} icon={<Icon name={icon} />} onClick={() => (key !== "podcast" || canPodcast()) && setTask(key)}>
                {label}
              </MenuItem>
            ))}
      </ActionMenu>
      {task && <PlaylistTask playlist={playlist} task={task} onClose={() => setTask(null)} onDone={task === "delete" ? onDeleted : undefined} />}
    </>
  );
}
