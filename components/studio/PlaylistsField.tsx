"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { loadVideoPlaylists } from "@/lib/actions/studio";
import { LearnMore } from "./Hint";
import NewPlaylistDialog from "./NewPlaylistDialog";
import { input, primary, secondary } from "./styles";

export type PlaylistRow = Awaited<ReturnType<typeof loadVideoPlaylists>>[number];

export function PlaylistPicker({ id, rows, picked, onChange, onMade, onDone }: { id: string; rows: PlaylistRow[] | null; picked: string[]; onChange: (ids: string[]) => void; onMade: (row: PlaylistRow) => void; onDone?: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const found = rows?.filter((r) => r.title.toLowerCase().includes(q.trim().toLowerCase())) ?? [];
  return (
    <>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Playlists"
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block" }}
        className="m-0 my-1 w-[min(400px,calc(100vw-32px))] rounded-lg bg-menu text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        <label className="flex h-12 items-center gap-3 border-b border-studio-border px-4">
          <Icon name="search" size={20} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a playlist" aria-label="Search for a playlist" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        <div className="max-h-[240px] overflow-y-auto py-2">
          {found.map((r) => (
            <label key={r.id} className="flex min-h-10 cursor-pointer items-center gap-3 px-4 py-1.5 text-sm hover:bg-hover">
              <input type="checkbox" checked={picked.includes(r.id)} onChange={(e) => onChange(e.target.checked ? [...picked, r.id] : picked.filter((p) => p !== r.id))} className="size-[18px] shrink-0 accent-text" />
              <span className="line-clamp-2">{r.title}</span>
            </label>
          ))}
          {!found.length && <p className="px-4 py-6 text-center text-sm text-muted">{rows?.length ? "No playlists found" : "Create a playlist to organize your videos"}</p>}
        </div>
        <div className="flex justify-between border-t border-studio-border px-4 py-3">
          <button
            type="button"
            onClick={() => {
              panel.current?.hidePopover();
              setCreating(true);
            }}
            className={secondary}
          >
            New playlist
          </button>
          <button
            type="button"
            onClick={() => {
              panel.current?.hidePopover();
              onDone?.();
            }}
            className={primary}
          >
            Done
          </button>
        </div>
      </div>
      {creating && (
        <NewPlaylistDialog
          onClose={() => setCreating(false)}
          onCreated={(playlist) => {
            setCreating(false);
            onMade({ ...playlist, has: false });
            onChange([...picked, playlist.id]);
          }}
        />
      )}
    </>
  );
}

export default function PlaylistsField({ videoId, value, onChange }: { videoId: string; value: string[] | undefined; onChange: (ids: string[]) => void }) {
  const id = `lists${useId().replace(/\W/g, "")}`;
  const [rows, setRows] = useState<PlaylistRow[] | null>(null);
  useEffect(() => {
    loadVideoPlaylists(videoId).then(setRows, () => {});
  }, [videoId]);
  const picked = value ?? rows?.filter((r) => r.has).map((r) => r.id) ?? [];
  const names = rows?.filter((r) => picked.includes(r.id)).map((r) => r.title) ?? [];
  return (
    <section>
      <h3 className="text-base font-medium">Playlists</h3>
      <p className="mt-1 text-sm text-muted">
        Add your video to one or more playlists to organize your content for viewers. <LearnMore article="playlists" />
      </p>
      <button type="button" disabled={!rows} popoverTarget={id} style={{ anchorName: `--${id}` }} className={`${input} mt-3 flex h-12 w-full max-w-[340px] items-center gap-3 pr-2 pl-3 text-left text-base focus-visible:border-text`}>
        <span className={`min-w-0 flex-1 truncate ${names.length ? "" : "text-muted"}`}>{names.length > 2 ? `${names.length} playlists` : names.join(", ") || "Select"}</span>
        <Icon name="chevronDown" className="shrink-0" />
      </button>
      <PlaylistPicker id={id} rows={rows} picked={picked} onChange={onChange} onMade={(row) => setRows([row, ...(rows ?? [])])} />
    </section>
  );
}
