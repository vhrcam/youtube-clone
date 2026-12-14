"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { sharePlaylist } from "@/components/watch/events";
import { MoreVertIcon, PlayTriangleIcon, SaveFilledIcon, SaveIcon, ShareIcon, EditIcon } from "@/components/watch/icons";
import { Confirm, SignInModal } from "@/components/watch/Modal";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { editPlaylist, removePlaylist, removeWatchedVideos, setPlaylistSaved } from "@/lib/actions/playlists";
import type { PlaylistDetail, Visibility } from "@/lib/playlists";
import { PlaylistIcon } from "./icons";

const VIS: Record<Visibility, { label: string; text: string; icon: "public" | "unlisted" | "lock" }> = {
  public: { label: "Public", text: "Anyone can search for and view", icon: "public" },
  unlisted: { label: "Unlisted", text: "Anyone with the link can view", icon: "unlisted" },
  private: { label: "Private", text: "Only you can view", icon: "lock" },
};

const round = "grid size-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30";

function Editable({ value, multiline, placeholder, onSave, onCancel }: { value: string; multiline?: boolean; placeholder: string; onSave: (v: string) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await onSave(text);
  };
  const field = "w-full border-b border-white bg-transparent pb-1 text-white outline-none placeholder:text-white/60 focus:border-b-2";
  return (
    <div>
      {multiline ? (
        <textarea autoFocus value={text} onChange={(e) => setText(e.target.value.slice(0, 5000))} rows={4} placeholder={placeholder} className={`${field} resize-none text-sm`} />
      ) : (
        <input autoFocus value={text} onChange={(e) => setText(e.target.value.slice(0, 150))} placeholder={placeholder} onKeyDown={(e) => e.key === "Enter" && save()} className={`${field} text-xl font-bold`} />
      )}
      <div className="mt-2 flex justify-end gap-2">
        <button onClick={onCancel} className="h-9 rounded-full px-4 text-sm font-medium text-white hover:bg-white/10">
          Cancel
        </button>
        <button disabled={busy || (!multiline && !text.trim())} onClick={save} className="h-9 rounded-full bg-white px-4 text-sm font-medium text-black disabled:bg-white/30 disabled:text-white/60">
          Save
        </button>
      </div>
    </div>
  );
}

export default function PlaylistHeader({
  playlist,
  count,
  first,
  ids,
  signedIn,
}: {
  playlist: PlaylistDetail;
  count: number;
  first: { id: string; thumbnail: string } | null;
  ids: string[];
  signedIn: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description);
  const [visibility, setVisibility] = useState(playlist.visibility);
  const [saved, setSaved] = useState(playlist.saved);
  const [editing, setEditing] = useState<"title" | "description" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const descRef = useRef<HTMLParagraphElement>(null);
  const [menu, setMenu] = useState<"more" | "visibility" | null>(null);
  const [dialog, setDialog] = useState<"delete" | "watched" | "signin" | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const moreRef = useDismiss<HTMLDivElement>(menu === "more", closeMenu);
  const visRef = useDismiss<HTMLDivElement>(menu === "visibility", closeMenu);

  useLayoutEffect(() => {
    const el = descRef.current;
    if (el && !expanded) setClamped(el.scrollHeight > el.clientHeight + 1);
  }, [description, editing, expanded]);

  const custom = playlist.kind === "custom";
  const editable = playlist.own && custom;
  const play = first ? `/watch?v=${first.id}&list=${playlist.id}` : null;
  const shuffle = () => {
    if (!ids.length) return;
    router.push(`/watch?v=${ids[Math.floor(Math.random() * ids.length)]}&list=${playlist.id}&shuffle=1`);
  };

  const save = async (patch: { title?: string; description?: string; visibility?: Visibility }) => {
    const result = await editPlaylist(playlist.dbId, patch);
    if (result && "needsChannel" in result) {
      if (await openCreateChannel()) return save(patch);
      return;
    }
    if (!result) return toast("Something went wrong");
    if (patch.title !== undefined) setTitle(patch.title.trim());
    if (patch.description !== undefined) setDescription(patch.description.trim());
    if (patch.visibility) setVisibility(patch.visibility);
    setEditing(null);
    router.refresh();
  };

  const toggleSaved = async () => {
    if (!signedIn) return setDialog("signin");
    const result = await setPlaylistSaved(playlist.id, !saved);
    if (!result) return;
    setSaved(result.saved);
    toast(result.saved ? "Saved to library" : "Removed from library");
  };

  const meta = [
    "Playlist",
    ...(editable || (custom && visibility === "public") ? [] : [VIS[visibility].label]),
    count === 1 ? "1 video" : `${count} videos`,
    ...(custom ? ["No views"] : []),
  ];

  return (
    <header
      style={{ background: playlist.color }}
      className="relative shrink-0 rounded-2xl p-6 text-white min-[1000px]:sticky min-[1000px]:top-20 min-[1000px]:h-[calc(100vh-104px)] min-[1000px]:w-[360px] min-[1000px]:overflow-y-auto min-[1000px]:[scrollbar-width:none]"
    >
      <div className="flex flex-col gap-6 max-[1000px]:sm:flex-row min-[1000px]:block">
        {play && first ? (
          <Link href={play} className="group relative block aspect-video w-full shrink-0 overflow-hidden rounded-lg max-[1000px]:sm:w-[300px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={first.thumbnail} alt="" className="absolute inset-0 size-full object-cover" />
            <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium group-hover:flex">
              <PlayTriangleIcon className="size-5" />
              Play all
            </span>
          </Link>
        ) : (
          <div className="grid aspect-video w-full shrink-0 place-items-center rounded-lg bg-black/20 max-[1000px]:sm:w-[300px]">
            <Icon name="playlists" size={40} className="text-white/70" />
          </div>
        )}
        <div className="min-w-0 flex-1 min-[1000px]:mt-4">
          {editing === "title" ? (
            <Editable value={title} placeholder="Title" onCancel={() => setEditing(null)} onSave={(v) => save({ title: v })} />
          ) : (
            <div className="flex items-start gap-2">
              <h1 className="line-clamp-3 min-w-0 flex-1 text-[28px] leading-[38px] font-bold break-words">{title}</h1>
              {editable && (
                <button aria-label="Edit title" onClick={() => setEditing("title")} className={round}>
                  <EditIcon className="size-6" />
                </button>
              )}
            </div>
          )}
          <div className="mt-3 flex items-center gap-2 text-xs leading-[18px]">
            <Avatar src={playlist.owner.avatar} name={playlist.owner.name} size={24} />
            {playlist.owner.handle ? (
              <Link href={`/@${playlist.owner.handle}`} className="font-medium hover:underline">
                by {playlist.owner.name}
              </Link>
            ) : (
              <span className="font-medium">by {playlist.owner.name}</span>
            )}
          </div>
          <p className="mt-2 text-xs leading-[18px] text-white/70">{meta.join(" • ")}</p>
          {editable && (
            <div ref={visRef} className="relative mt-3">
              <button onClick={() => setMenu(menu === "visibility" ? null : "visibility")} className="flex h-8 items-center gap-1.5 rounded-lg bg-white/10 pr-2 pl-3 text-xs font-medium hover:bg-white/20">
                <Icon name={VIS[visibility].icon} size={16} />
                {VIS[visibility].label}
                <Icon name="chevronDown" size={18} />
              </button>
              {menu === "visibility" && (
                <MenuPanel className="top-9 left-0 w-[280px] text-text">
                  {(Object.keys(VIS) as Visibility[]).map((v) => (
                    <button
                      key={v}
                      role="menuitemradio"
                      aria-checked={v === visibility}
                      onClick={() => {
                        setMenu(null);
                        if (v !== visibility) void save({ visibility: v });
                      }}
                      className="flex w-full items-start gap-4 px-4 py-2 text-left hover:bg-hover"
                    >
                      <Icon name={VIS[v].icon} className="mt-0.5" />
                      <span>
                        <span className="block text-sm">{VIS[v].label}</span>
                        <span className="block text-xs text-muted">{VIS[v].text}</span>
                      </span>
                    </button>
                  ))}
                </MenuPanel>
              )}
            </div>
          )}
          {editing === "description" ? (
            <div className="mt-4">
              <Editable value={description} multiline placeholder="Description" onCancel={() => setEditing(null)} onSave={(v) => save({ description: v })} />
            </div>
          ) : description ? (
            <div className="mt-4 flex items-start gap-2">
              <div className="relative min-w-0 flex-1 text-xs leading-[18px] text-white/70">
                <p ref={descRef} className={`break-words whitespace-pre-line ${expanded ? "" : "line-clamp-2"}`}>
                  {description}
                </p>
                {expanded ? (
                  <button onClick={() => setExpanded(false)} className="font-medium text-white">
                    Show less
                  </button>
                ) : (
                  clamped && (
                    <button
                      onClick={() => setExpanded(true)}
                      style={{ background: `linear-gradient(to right, transparent, ${playlist.color} 20px)` }}
                      className="absolute right-0 bottom-0 pl-6 font-medium text-white"
                    >
                      ...more
                    </button>
                  )
                )}
              </div>
              {editable && (
                <button aria-label="Edit description" onClick={() => setEditing("description")} className={round}>
                  <EditIcon className="size-6" />
                </button>
              )}
            </div>
          ) : (
            editable && (
              <button onClick={() => setEditing("description")} className="mt-4 flex items-center gap-2 text-xs font-medium text-white/70 hover:text-white">
                <EditIcon className="size-4" />
                Add description
              </button>
            )
          )}
          <div className="mt-4 flex items-center gap-2">
            {play ? (
              <Link href={play} className="flex h-10 w-[168px] items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-black hover:bg-white/90">
                <PlaylistIcon name="play" />
                Play all
              </Link>
            ) : (
              <span className="flex h-10 w-[168px] items-center justify-center gap-1.5 rounded-full bg-white/30 text-sm font-medium text-white/70">
                <PlaylistIcon name="play" />
                Play all
              </span>
            )}
            {!playlist.own && custom && (
              <button aria-label={saved ? "Remove from library" : "Save playlist"} aria-pressed={saved} onClick={toggleSaved} className={round}>
                {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
              </button>
            )}
            {custom && visibility !== "private" && (
              <button aria-label="Share" onClick={() => sharePlaylist(playlist.id, title, first?.thumbnail ?? null)} className={round}>
                <ShareIcon className="size-6" />
              </button>
            )}
            <div ref={moreRef} className="relative">
              <button aria-label="More actions" onClick={() => setMenu(menu === "more" ? null : "more")} className={round}>
                <MoreVertIcon className="size-6" />
              </button>
              {menu === "more" && (
                <MenuPanel className="top-11 left-0 w-max min-w-[200px] text-text">
                  <MenuItem
                    icon={<PlaylistIcon name="shuffle" />}
                    onClick={() => {
                      setMenu(null);
                      shuffle();
                    }}
                  >
                    Shuffle
                  </MenuItem>
                  {playlist.kind === "watch_later" && (
                    <MenuItem
                      icon={<PlaylistIcon name="removeWatched" />}
                      onClick={() => {
                        setMenu(null);
                        setDialog("watched");
                      }}
                    >
                      Remove watched videos
                    </MenuItem>
                  )}
                  {editable && (
                    <MenuItem
                      icon={<Icon name="trash" />}
                      onClick={() => {
                        setMenu(null);
                        setDialog("delete");
                      }}
                    >
                      Delete playlist
                    </MenuItem>
                  )}
                </MenuPanel>
              )}
            </div>
          </div>
        </div>
      </div>

      {dialog === "delete" && (
        <Confirm
          title="Delete playlist"
          action="Delete"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            if (!(await removePlaylist(playlist.dbId))) return toast("Something went wrong");
            toast("Playlist deleted");
            router.push("/feed/playlists");
          }}
        >
          <p className="text-text">Are you sure you want to delete {title}?</p>
          <p>Note: Deleting playlists is a permanent action and cannot be undone.</p>
        </Confirm>
      )}
      {dialog === "watched" && (
        <Confirm
          title="Remove watched videos"
          action="Remove"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const n = await removeWatchedVideos();
            toast(n ? `Removed ${n} watched video${n === 1 ? "" : "s"}` : "No watched videos to remove");
            router.refresh();
          }}
        >
          <p className="text-text">Are you sure you want to remove all watched videos from Watch later?</p>
        </Confirm>
      )}
      {dialog === "signin" && <SignInModal title="Want to watch this again later?" text="Sign in to save this playlist." onClose={() => setDialog(null)} />}
    </header>
  );
}
