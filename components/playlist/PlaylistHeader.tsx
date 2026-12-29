"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { sharePlaylist } from "@/components/watch/events";
import { MoreVertIcon, PlayTriangleIcon, SaveFilledIcon, SaveIcon, ShareIcon, EditIcon } from "@/components/watch/icons";
import Modal, { Confirm } from "@/components/watch/Modal";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { editPlaylist, joinCollaboration, playlistColor, removePlaylist, removeWatchedVideos, setPlaylistSaved } from "@/lib/actions/playlists";
import { formatFullViews } from "@/lib/format";
import type { PlaylistDetail, Visibility } from "@/lib/playlists";
import AboutCourse from "./AboutCourse";
import AddVideosDialog from "./AddVideosDialog";
import CollaborateDialog from "./CollaborateDialog";
import { PlaylistIcon } from "./icons";
import SettingsDialog, { type Settings } from "./SettingsDialog";
import { VIS } from "./visibility";

const round = "grid size-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30";

export default function PlaylistHeader({
  playlist,
  count,
  first,
  ids,
  course,
  signedIn,
}: {
  playlist: PlaylistDetail;
  count: number;
  first: { id: string; thumbnail: string } | null;
  ids: string[];
  course: { done: number; next?: string; started: boolean; seconds: number } | null;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description);
  const [visibility, setVisibility] = useState(playlist.visibility);
  const [saved, setSaved] = useState(playlist.saved);
  const [paint, setPaint] = useState({ id: playlist.firstVideo, color: playlist.color });
  const [collab, setCollab] = useState(playlist.collab);
  const [editing, setEditing] = useState(false);
  const stale = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const descRef = useRef<HTMLParagraphElement>(null);
  const [menu, setMenu] = useState<"more" | "visibility" | null>(null);
  const [dialog, setDialog] = useState<"about" | "add" | "delete" | "watched" | "signin" | "collab" | "join" | "joinSignIn" | "leave" | null>(
    playlist.collab.invite === "valid" ? (signedIn ? "join" : "joinSignIn") : null,
  );
  const closeMenu = useCallback(() => setMenu(null), []);
  const moreRef = useDismiss<HTMLDivElement>(menu === "more", closeMenu);
  const visRef = useDismiss<HTMLDivElement>(menu === "visibility", closeMenu);

  useEffect(() => {
    const el = descRef.current;
    if (!el || expanded) return;
    const observer = new ResizeObserver(() => setClamped(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [description, expanded]);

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
  const play = first ? `/watch?v=${course?.next ?? first.id}&list=${playlist.id}` : null;
  const playLabel = !course ? "Play all" : course.started && course.next ? "Continue" : "Play";
  const shuffle = () => {
    if (!ids.length) return;
    router.push(`/watch?v=${ids[Math.floor(Math.random() * ids.length)]}&list=${playlist.id}&shuffle=1`);
  };

  const save = async (patch: Partial<Settings>) => {
    const { voting, ...rest } = patch;
    const result = await editPlaylist(playlist.dbId, voting ? { ...rest, voting } : rest);
    if (result && "needsChannel" in result) {
      if (await openCreateChannel()) return save(patch);
      return;
    }
    if (!result) return toast("Something went wrong");
    if (patch.title !== undefined) setTitle(patch.title.trim());
    if (patch.description !== undefined) setDescription(patch.description.trim());
    if (patch.visibility) setVisibility(patch.visibility);
    setEditing(false);
    router.refresh();
  };

  const closeSettings = () => {
    setEditing(false);
    if (stale.current) router.refresh();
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
    : [course ? "Course" : "Playlist", ...(editable || (custom && visibility === "public") ? [] : [VIS[visibility].label]), videos, ...(custom ? [views] : [])];

  return (
    <>
      <header
        style={{ background: paint.color }}
        className="relative shrink-0 px-4 py-6 text-white min-[792px]:px-[107px] min-[1096px]:sticky min-[1096px]:top-20 min-[1096px]:h-[calc(100vh-104px)] min-[1096px]:w-[360px] min-[1096px]:overflow-y-auto min-[1096px]:rounded-2xl min-[1096px]:px-6 min-[1096px]:[scrollbar-width:none]"
      >
        {first && (
          <div aria-hidden className="absolute inset-0 overflow-hidden rounded-[inherit]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={first.thumbnail} alt="" className="absolute top-1/2 left-1/2 w-[200%] max-w-none -translate-1/2 blur-2xl min-[1096px]:top-[180px]" />
            <div className="absolute inset-0" style={{ background: `linear-gradient(color-mix(in srgb, ${paint.color} 80%, transparent), color-mix(in srgb, ${paint.color} 30%, transparent) 33%, color-mix(in srgb, ${paint.color} 80%, transparent))` }} />
          </div>
        )}
        <div className="relative flex flex-col gap-4 min-[840px]:max-[1096px]:flex-row min-[840px]:max-[1096px]:items-center">
          {play && first ? (
            <Link href={play} className="group relative block aspect-video w-full shrink-0 overflow-hidden rounded-lg min-[840px]:max-[1024px]:w-[284px] min-[1024px]:max-[1096px]:w-[427px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={first.thumbnail} alt="" className="absolute inset-0 size-full object-cover" />
              <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium group-hover:flex">
                <PlayTriangleIcon className="size-5" />
                {playLabel}
              </span>
            </Link>
          ) : (
            <div className="grid aspect-video w-full shrink-0 place-items-center rounded-lg bg-black/20 min-[840px]:max-[1024px]:w-[284px] min-[1024px]:max-[1096px]:w-[427px]">
              <Icon name="playlists" size={40} className="text-white/70" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 translate={playlist.id === "WL" || playlist.id === "LL" ? undefined : "no"} className="line-clamp-3 text-2xl leading-8 font-bold break-words min-[600px]:text-4xl min-[600px]:leading-[50px] min-[1096px]:text-[28px] min-[1096px]:leading-[38px]">{title}</h1>
            <div className="text-xs leading-[18px] min-[600px]:max-[1096px]:flex min-[600px]:max-[1096px]:flex-wrap min-[600px]:max-[1096px]:items-center">
              {chart ? (
                playlist.owner.name && <p translate="no" className="flex h-[34px] items-center font-medium">{playlist.owner.name}</p>
              ) : (
                <div className="flex h-[34px] items-center gap-2">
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
                        by <span translate="no">{playlist.owner.name}</span>
                      </Link>
                    ) : (
                      <>
                        by <span translate="no">{playlist.owner.name}</span>
                      </>
                    )}
                    {collaborative && ` and ${people.length === 1 ? "1 collaborator" : `${people.length} collaborators`}`}
                  </span>
                </div>
              )}
              <span className="mx-1 hidden text-white/70 min-[600px]:max-[1096px]:inline">•</span>
              <p className="mt-0.5 text-white/70 min-[600px]:max-[1096px]:mt-0">{meta.join(" • ")}</p>
            </div>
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
            {(description || course) && (
              <div className="relative mt-3 text-xs leading-[18px] text-white/70">
                <p
                  ref={descRef}
                  className={`break-words whitespace-pre-line ${expanded ? "" : "max-h-9 overflow-hidden min-[600px]:max-[1096px]:max-h-[18px]"} ${clamped && !expanded ? "[mask:linear-gradient(#000_0_0)_top/100%_calc(100%-18px)_no-repeat,linear-gradient(to_left,transparent_40px,#000_72px)_bottom/100%_18px_no-repeat]" : ""}`}
                >
                  {description}
                </p>
                {expanded ? (
                  <button onClick={() => setExpanded(false)} className="font-medium text-white">
                    Show less
                  </button>
                ) : (
                  (clamped || course) && (
                    <button onClick={() => (course ? setDialog("about") : setExpanded(true))} className={`font-medium text-white ${clamped ? "absolute right-0 bottom-0" : ""}`}>
                      ...more
                    </button>
                  )
                )}
              </div>
            )}
            {chart && (
              <div className="mt-4 flex gap-2">
                <button aria-label="Share" onClick={() => sharePlaylist(playlist.id, title, first?.thumbnail ?? null)} className={round}>
                  <ShareIcon className="size-6" />
                </button>
              </div>
            )}
            <div className="mt-3 flex items-center gap-2">
              {play ? (
                <Link href={play} className={`flex h-10 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-black hover:bg-white/90 ${chart ? "flex-1" : "max-[840px]:flex-1 min-[840px]:max-[1096px]:px-4 min-[1096px]:w-[168px]"}`}>
                  <PlaylistIcon name="play" />
                  {playLabel}
                </Link>
              ) : (
                <span className="flex h-10 items-center justify-center max-[840px]:flex-1 min-[840px]:max-[1096px]:px-4 min-[1096px]:w-[168px] gap-1.5 rounded-full bg-white/30 text-sm font-medium text-white/70">
                  <PlaylistIcon name="play" />
                  {playLabel}
                </span>
              )}
              {!playlist.own && custom && (
                <button
                  aria-label={saved ? `Remove from ${course ? "Your courses" : "library"}` : `Save ${course ? "course" : "playlist"}`}
                  aria-pressed={saved}
                  onClick={() => (saved && playlist.collab.member ? setDialog("leave") : toggleSaved())}
                  className={round}
                >
                  {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
                </button>
              )}
              {editable && (
                <button aria-label="Edit playlist" onClick={() => setEditing(true)} className={round}>
                  <EditIcon className="size-6" />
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
                  <MenuPanel className="top-11 left-0 w-max min-w-[200px] text-text max-[840px]:right-0 max-[840px]:left-auto">
                    {(editable || playlist.collab.member) && (
                      <MenuItem
                        icon={<PlaylistIcon name="add" />}
                        onClick={() => {
                          setMenu(null);
                          setDialog("add");
                        }}
                      >
                        Add videos
                      </MenuItem>
                    )}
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
      {dialog === "about" && course && (
        <AboutCourse
          description={description}
          createdAt={playlist.createdAt ?? playlist.updatedAt}
          seconds={course.seconds}
          done={course.done}
          total={count}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "add" && (
        <AddVideosDialog
          list={playlist.dbId}
          has={ids}
          onClose={() => setDialog(null)}
          onAdded={(name) => {
            setDialog(null);
            toast(`Saved to ${name}`);
            router.refresh();
          }}
        />
      )}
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
      {dialog === "signin" && <SignInCard title="Want to watch this again later?" text="Sign in to save this playlist." onClose={() => setDialog(null)} />}
      {dialog === "joinSignIn" && <SignInCard title="Want to collaborate on this playlist?" text="Sign in to join this playlist." onClose={() => setDialog(null)} />}
      {editing && (
        <SettingsDialog
          playlist={{ title, description, visibility, voting: playlist.voting }}
          thumbnail={first?.thumbnail ?? null}
          collaborative={collab.on}
          covered={dialog === "collab"}
          onCollaborate={() => setDialog("collab")}
          onSave={save}
          onClose={closeSettings}
        />
      )}
      {dialog === "collab" && (
        <CollaborateDialog
          playlist={{ id: playlist.id, dbId: playlist.dbId, title, visibility }}
          owner={playlist.owner}
          collab={collab}
          own={editable}
          onClose={(changed, next) => {
            setDialog(null);
            setCollab(next);
            if (!changed) return;
            if (editing) stale.current = true;
            else router.refresh();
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
