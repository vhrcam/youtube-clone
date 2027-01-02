"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { textError } from "@/components/playlist/labels";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { createPlaylistWith, loadSaveOptions, setSaved } from "@/lib/actions/playlists";
import type { SaveOption, Visibility } from "@/lib/playlists";
import { announceSaved, kidsOff } from "./events";
import { ChevronDownIcon, SaveFilledIcon, SaveIcon } from "./icons";
import Modal, { CloseButton } from "./Modal";

const LABELS: Record<Visibility, [string, string]> = {
  public: ["Public", "Anyone can search for and view"],
  unlisted: ["Unlisted", "Anyone with the link can view"],
  private: ["Private", "Only you can view"],
};

export default function SaveDialog({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [rows, setRows] = useState<SaveOption[] | null | undefined>(undefined);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadSaveOptions(videoId).then((options) => {
      if (options !== "kids") return setRows(options);
      onClose();
      kidsOff();
    });
  }, [videoId, onClose]);

  if (rows === null) return <SignInCard title="Want to watch this again later?" text="Sign in to add this video to a playlist." onClose={onClose} />;
  if (creating) return <NewPlaylist videoId={videoId} onClose={onClose} />;

  const pick = async (row: SaveOption) => {
    onClose();
    const result = await setSaved(videoId, row.id, !row.saved);
    if (!result) return toast("Something went wrong");
    announceSaved(videoId, result.saved);
    toast(row.saved ? `Removed from ${result.title}` : `Saved to ${result.title}`);
  };

  return (
    <Modal label="Save video to..." onClose={onClose} className="w-[400px] pb-4">
      <h2 className="px-6 pt-5 pb-3 text-base leading-[22px]">Save video to...</h2>
      <CloseButton onClick={onClose} />
      {rows === undefined ? (
        <div className="grid h-[120px] place-items-center">
          <svg viewBox="0 0 32 32" className="size-8 animate-spin [animation-duration:1.2s]" aria-label="Loading">
            <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" strokeDasharray="60 100" />
          </svg>
        </div>
      ) : (
        <ul className="max-h-[min(392px,60vh)] overflow-y-auto">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                aria-pressed={row.saved}
                className="flex w-full items-center gap-4 px-6 py-2 text-left hover:bg-hover active:bg-press"
                onClick={() => pick(row)}
              >
                {row.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={row.thumbnail} alt="" className="aspect-video w-16 shrink-0 rounded-[4px] object-cover" />
                ) : (
                  <span className="grid aspect-video w-16 shrink-0 place-items-center rounded-[4px] bg-chip text-muted">
                    <Icon name={row.watchLater ? "watchLater" : "playlists"} size={20} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span translate={row.watchLater ? undefined : "no"} className="block truncate text-sm leading-5">
                    {row.title}
                  </span>
                  <span className="block text-xs leading-[18px] text-muted">{LABELS[row.visibility][0]}</span>
                </span>
                {row.saved ? <SaveFilledIcon className="size-6 shrink-0" /> : <SaveIcon className="size-6 shrink-0" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="px-6 pt-3">
        <button
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-chip text-sm font-medium hover:bg-chip-hover active:bg-press"
          onClick={() => setCreating(true)}
        >
          <Icon name="add" />
          New playlist
        </button>
      </div>
    </Modal>
  );
}

function NewPlaylist({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [menu, setMenu] = useState(false);
  const [pending, start] = useTransition();
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const name = title.trim();
  const error = textError("title", title);

  const create = () =>
    start(async () => {
      let result = await createPlaylistWith(videoId, name, visibility);
      if (result && "needsChannel" in result) {
        onClose();
        if (!(await openCreateChannel())) return;
        result = await createPlaylistWith(videoId, name, visibility);
      }
      if (!result || "needsChannel" in result) return;
      onClose();
      announceSaved(videoId, result.saved);
      toast(`Saved to ${result.title}`);
    });

  return (
    <Modal label="New playlist" onClose={onClose} className="w-[400px] px-6 pt-5 pb-4">
      <h2 className="text-base leading-[22px]">New playlist</h2>
      <label className="mt-5 block rounded-lg border border-input-border px-3 pt-2 pb-1.5 focus-within:border-blue">
        <span className="flex justify-between text-xs leading-4 text-muted">
          Title
          <span>{title.length}/150</span>
        </span>
        <input
          autoFocus
          value={title}
          maxLength={150}
          placeholder="Choose a title"
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && name && !error && !pending && create()}
          className="mt-0.5 w-full bg-transparent text-base leading-6 outline-none placeholder:text-muted"
        />
      </label>
      {error && <p className="mt-1 px-3 text-xs leading-[18px] text-[#d32f2f] dark:text-[#ff4e45]">{error}</p>}
      <div ref={menuRef} className="relative mt-4">
        <button
          aria-haspopup="menu"
          aria-expanded={menu}
          className="flex w-full items-center rounded-lg border border-input-border px-3 pt-2 pb-1.5 text-left"
          onClick={() => setMenu(!menu)}
        >
          <span className="flex-1">
            <span className="block text-xs leading-4 text-muted">Visibility</span>
            <span className="mt-0.5 block text-base leading-6">{LABELS[visibility][0]}</span>
          </span>
          <ChevronDownIcon className="size-6" />
        </button>
        {menu && (
          <MenuPanel className="top-full left-0 mt-1 w-full">
            {(Object.keys(LABELS) as Visibility[]).map((v) => (
              <button
                key={v}
                role="menuitemradio"
                aria-checked={v === visibility}
                className={`block w-full px-4 py-2 text-left hover:bg-hover ${v === visibility ? "bg-hover" : ""}`}
                onClick={() => {
                  setVisibility(v);
                  setMenu(false);
                }}
              >
                <span className="block text-sm leading-5">{LABELS[v][0]}</span>
                <span className="block text-xs leading-[18px] text-muted">{LABELS[v][1]}</span>
              </button>
            ))}
          </MenuPanel>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover active:bg-press" onClick={onClose}>
          Cancel
        </button>
        <button
          disabled={!name || error !== null || pending}
          className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text disabled:bg-chip disabled:text-muted"
          onClick={create}
        >
          Create
        </button>
      </div>
    </Modal>
  );
}
