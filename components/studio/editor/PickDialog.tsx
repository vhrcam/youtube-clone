"use client";

import type { Target } from "@/lib/endscreenLayout";
import { ChannelPicker, clock, type EditorOptions, PlaylistPicker, VideoPicker } from "../EditorParts";
import StudioDialog from "../StudioDialog";

export type PickKind = "video" | "playlist" | "channel";

export default function PickDialog({ kind, options, onClose, onPick }: { kind: PickKind; options: EditorOptions | null; onClose: () => void; onPick: (id: string, target: Target) => void }) {
  return (
    <StudioDialog title={kind === "video" ? "Choose specific video" : `Choose a ${kind}`} scroll onClose={onClose}>
      {kind === "video" && <VideoPicker options={options} onPick={(v) => onPick(v.id, { title: v.title, image: v.thumbnail, note: clock(v.duration) })} />}
      {kind === "playlist" && options && <PlaylistPicker playlists={options.playlists} onPick={(p) => onPick(p.id, { title: p.title, image: p.thumbnail, note: String(p.count) })} />}
      {kind === "channel" && <ChannelPicker skip={options?.channel.id} onPick={(c) => onPick(c.id, { title: c.name, image: c.avatar, note: `@${c.handle}` })} />}
    </StudioDialog>
  );
}
