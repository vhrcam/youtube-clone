"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { sharePlaylist } from "@/components/watch/events";
import { MoreVertIcon, PlayTriangleIcon, SaveFilledIcon, SaveIcon, ShareIcon, EditIcon } from "@/components/watch/icons";
import Modal, { Confirm, SignInModal } from "@/components/watch/Modal";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { editPlaylist, joinCollaboration, playlistColor, removePlaylist, removeWatchedVideos, setPlaylistSaved } from "@/lib/actions/playlists";
import { formatFullViews } from "@/lib/format";
import type { PlaylistDetail, Visibility } from "@/lib/playlists";
import CollaborateDialog from "./CollaborateDialog";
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
  const [paint, setPaint] = useState({ id: playlist.firstVideo, color: playlist.color });
  const [editing, setEditing] = useState<"title" | "description" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const descRef = useRef<HTMLParagraphElement>(null);
  const [menu, setMenu] = useState<"more" | "visibility" | null>(null);
  const [dialog, setDialog] = useState<"delete" | "watched" | "signin" | "collab" | "join" | "joinSignIn" | "leave" | null>(
    playlist.collab.invite === "valid" ? (signedIn ? "join" : "joinSignIn") : null,
  );
  const closeMenu = useCallback(() => setMenu(null), []);
  const moreRef = useDismiss<HTMLDivElement>(menu === "more", closeMenu);
  const visRef = useDismiss<HTMLDivElement>(menu === "visibility", closeMenu);

  useLayoutEffect(() => {
    const el = descRef.current;
    if (el && !expanded) setClamped(el.scrollHeight > el.clientHeight + 1);
  }, [description, editing, expanded]);

  useEffect(() => {
    if (playlist.collab.invite === "invalid") toast("This invite link is no longer valid");
  }, [playlist.collab.invite]);

  const firstId = first?.id ?? null;
  useEffect(() => {
    if (firstId === paint.id) return;
    let stale = false;
    void playlistColor(firstId).then((color) => !stale && setPaint({ id: firstId, color }));
    return () => void (stale = true);
  }, [firstId, paint.id]);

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
    if (playlist.collab.member) router.refresh();
  };

  const join = async () => {
    setDialog(null);
    if (!(await joinCollaboration(playlist.dbId, new URLSearchParams(location.search).get("jct") ?? ""))) return toast("This invite link is no longer valid");
    toast(`Joined ${title}`);
    router.replace(`/playlist?list=${playlist.id}`);
  };

  const people = playlist.collab.people;
  const collaborative = playlist.collab.on && people.length > 0;

  const chart = playlist.kind === "chart";
  const videos = count === 1 ? "1 video" : `${count} videos`;
  const views = playlist.views ? formatFullViews(playlist.views) : "No views";
  const meta = chart
    ? [videos, views, "Updated today"]
    : ["Playlist", ...(editable || (custom && visibility === "public") ? [] : [VIS[visibility].label]), videos, ...(custom ? [views] : [])];

  return (
    <>
      <header
        style={{ background: paint.color }}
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
            {chart ? (
              playlist.owner.name && <p className="mt-3 text-xs leading-[18px] font-medium">{playlist.owner.name}</p>
            ) : (
              <div className="mt-3 flex items-center gap-2 text-xs leading-[18px]">
                {collaborative ? (
                  <button aria-label="Collaborators" onClick={() => setDialog("collab")} className="flex shrink-0 items-center">
                    {[playlist.owner, ...people].slice(0, 4).map((p, i) => (
                      <span key={p.userId} style={{ background: paint.color }} className={`rounded-full p-0.5 ${i ? "-ml-2.5" : "-ml-0.5"}`}>
                        <Avatar src={p.avatar} name={p.name} size={24} />
                      </span>
                    ))}
                  </button>
                ) : (
                  <Avatar src={playlist.owner.avatar} name={playlist.owner.name} size={24} />
                )}
                <span className="font-medium">
                  {playlist.owner.handle ? (
                    <Link href={`/@${playlist.owner.handle}`} className="hover:underline">
                      by {playlist.owner.name}
                    </Link>
                  ) : (
                    <>by {playlist.owner.name}</>
                  )}
                  {collaborative && ` and ${people.length === 1 ? "1 collaborator" : `${people.length} collaborators`}`}
                </span>
              </div>
            )}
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
                        style={{ background: `linear-gradient(to right, transparent, ${paint.color} 20px)` }}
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
            {chart && (
              <div className="mt-4 flex gap-2">
                <button aria-label="Share" onClick={() => sharePlaylist(playlist.id, title, first?.thumbnail ?? null)} className={round}>
                  <ShareIcon className="size-6" />
                </button>
              </div>
            )}
            <div className="mt-4 flex items-center gap-2">
              {play ? (
                <Link href={play} className={`flex h-10 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-black hover:bg-white/90 ${chart ? "flex-1" : "w-[168px]"}`}>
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
                <button
                  aria-label={saved ? "Remove from library" : "Save playlist"}
                  aria-pressed={saved}
                  onClick={() => (saved && playlist.collab.member ? setDialog("leave") : toggleSaved())}
                  className={round}
                >
                  {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
                </button>
              )}
              {chart && (
                <button onClick={shuffle} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-white/10 text-sm font-medium hover:bg-white/20 active:bg-white/30">
                  <PlaylistIcon name="shuffle" />
                  Shuffle
                </button>
              )}
              {custom && visibility !== "private" && (
                <button aria-label="Share" onClick={() => sharePlaylist(playlist.id, title, first?.thumbnail ?? null, editable ? () => setDialog("collab") : undefined)} className={round}>
                  <ShareIcon className="size-6" />
                </button>
              )}
              <div ref={moreRef} className={chart ? "hidden" : "relative"}>
                {!chart && (
                  <button aria-label="More actions" onClick={() => setMenu(menu === "more" ? null : "more")} className={round}>
                    <MoreVertIcon className="size-6" />
                  </button>
                )}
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
                        icon={<PlaylistIcon name="personAdd" />}
                        onClick={() => {
                          setMenu(null);
                          setDialog("collab");
                        }}
                      >
                        Collaborate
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
      </header>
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
      {dialog === "joinSignIn" && <SignInModal title="Want to collaborate on this playlist?" text="Sign in to join this playlist." onClose={() => setDialog(null)} />}
      {dialog === "collab" && (
        <CollaborateDialog
          playlist={{ id: playlist.id, dbId: playlist.dbId, title, visibility }}
          owner={playlist.owner}
          collab={playlist.collab}
          own={editable}
          onClose={(changed) => {
            setDialog(null);
            if (changed) router.refresh();
          }}
        />
      )}
      {dialog === "join" && (
        <Modal label="Join playlist" onClose={() => setDialog(null)} className="w-[400px]">
          <div className="flex flex-col items-center px-6 pt-8 text-center">
            <Avatar src={playlist.owner.avatar} name={playlist.owner.name} size={64} />
            <h2 className="mt-4 text-xl font-bold break-words">Join {title}?</h2>
            <p className="mt-2 text-sm text-muted">
              {playlist.owner.name} invited you to collaborate. Collaborators can add videos to this playlist and remove the videos they added, and their profile picture is shown on the
              videos they add.
            </p>
          </div>
          <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
            <button onClick={() => setDialog(null)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
              Not now
            </button>
            <button onClick={join} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
              Join
            </button>
          </div>
        </Modal>
      )}
      {dialog === "leave" && (
        <Confirm title="Leave playlist?" action="Leave" onClose={() => setDialog(null)} onConfirm={toggleSaved}>
          <p className="text-text">You won&apos;t be able to add videos to {title} anymore.</p>
          <p>Any videos you added will stay on the playlist.</p>
        </Confirm>
      )}
    </>
  );
}
