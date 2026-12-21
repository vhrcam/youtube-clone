"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuDivider, MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { ChannelName } from "@/components/video/VideoCard";
import MembersOnly from "@/components/video/MembersOnly";
import Thumbnail from "@/components/video/Thumbnail";
import { addToQueue, openSave, openShare, saveToWatchLater } from "@/components/watch/events";
import { SortIcon } from "@/components/watch/icons";
import { formatAgoShort, formatCount } from "@/lib/format";
import type { PlaylistEntry, PlaylistKind } from "@/lib/playlists";
import { PlaylistIcon } from "./icons";

export type Sort = "manual" | "added_new" | "added_old" | "popular" | "published_new" | "published_old";

export const SORTS: [Sort, string][] = [
  ["manual", "Manual"],
  ["added_new", "Date added (newest)"],
  ["added_old", "Date added (oldest)"],
  ["popular", "Most popular"],
  ["published_new", "Date published (newest)"],
  ["published_old", "Date published (oldest)"],
];

export function sorted(items: PlaylistEntry[], sort: Sort) {
  const by: Record<Sort, (a: PlaylistEntry, b: PlaylistEntry) => number> = {
    manual: () => 0,
    added_new: (a, b) => b.addedAt - a.addedAt,
    added_old: (a, b) => a.addedAt - b.addedAt,
    popular: (a, b) => b.views - a.views,
    published_new: (a, b) => b.publishedAt - a.publishedAt,
    published_old: (a, b) => a.publishedAt - b.publishedAt,
  };
  return sort === "manual" ? items : [...items].sort(by[sort]);
}

function EntryMenu({
  video,
  kind,
  title,
  own,
  removable,
  signedIn,
  onRemove,
  onMove,
}: {
  video: PlaylistEntry;
  kind: PlaylistKind;
  title: string;
  own: boolean;
  removable: boolean;
  signedIn: boolean;
  onRemove: () => void;
  onMove: (to: "top" | "bottom") => void;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const run = (fn: () => void) => () => {
    close();
    fn();
  };
  return (
    <div ref={ref} data-open={open || undefined} className="absolute -top-1.5 right-0">
      <button aria-label="Action menu" onClick={() => setOpen(!open)} className="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-10 right-0 w-max min-w-[220px]">
          <MenuItem icon={<Icon name="playlists" />} onClick={run(() => addToQueue(video.id))}>
            Add to queue
          </MenuItem>
          {signedIn && kind !== "watch_later" && (
            <MenuItem icon={<Icon name="watchLater" />} onClick={run(() => saveToWatchLater(video.id))}>
              Save to Watch later
            </MenuItem>
          )}
          <MenuItem icon={<Icon name="playlists" />} onClick={run(() => openSave(video.id))}>
            Save to playlist
          </MenuItem>
          {removable && (
            <MenuItem icon={<Icon name="trash" />} onClick={run(onRemove)}>
              Remove from {title}
            </MenuItem>
          )}
          <MenuDivider />
          <MenuItem icon={<Icon name="upload" />} onClick={run(() => openShare(video.id))}>
            Share
          </MenuItem>
          {own && kind !== "liked" && (
            <>
              <MenuDivider />
              <MenuItem icon={<PlaylistIcon name="top" />} onClick={run(() => onMove("top"))}>
                Move to top
              </MenuItem>
              <MenuItem icon={<PlaylistIcon name="bottom" />} onClick={run(() => onMove("bottom"))}>
                Move to bottom
              </MenuItem>
            </>
          )}
        </MenuPanel>
      )}
    </div>
  );
}

export default function PlaylistEntries({
  items,
  list,
  kind,
  title,
  own,
  collab,
  member,
  hidden,
  now,
  signedIn,
  sort,
  setSort,
  onRemove,
  onMove,
  onDragOver,
  onDragDone,
}: {
  items: PlaylistEntry[];
  list: string;
  kind: PlaylistKind;
  title: string;
  own: boolean;
  collab: boolean;
  member: boolean;
  hidden: number;
  now: number;
  signedIn: boolean;
  sort: Sort;
  setSort: (s: Sort) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, to: "top" | "bottom") => void;
  onDragOver: (dragged: string, over: string) => void;
  onDragDone: (id: string) => void;
}) {
  const [sortOpen, setSortOpen] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const closeSort = useCallback(() => setSortOpen(false), []);
  const sortRef = useDismiss<HTMLDivElement>(sortOpen, closeSort);
  const draggable = own && kind !== "liked" && sort === "manual";
  const shown = sorted(items, sort);

  return (
    <div className="min-w-0 flex-1 pt-4 max-[1000px]:pt-0">
      {own && kind !== "liked" && items.length > 1 && (
        <div ref={sortRef} className="relative mb-2">
          <button onClick={() => setSortOpen(!sortOpen)} className="flex h-9 items-center gap-2 rounded-full pr-4 pl-2 text-sm font-medium hover:bg-hover">
            <SortIcon className="size-6" />
            Sort
          </button>
          {sortOpen && (
            <MenuPanel className="top-10 left-0 w-max min-w-[220px]">
              {SORTS.map(([key, label]) => (
                <button
                  key={key}
                  role="menuitemradio"
                  aria-checked={key === sort}
                  onClick={() => {
                    setSort(key);
                    setSortOpen(false);
                  }}
                  className={`flex h-12 w-full items-center px-4 text-left text-sm hover:bg-hover ${key === sort ? "bg-chip" : ""}`}
                >
                  {label}
                </button>
              ))}
            </MenuPanel>
          )}
        </div>
      )}
      {hidden > 0 && (
        <p className="mb-4 text-sm text-muted">
          {hidden} unavailable video{hidden === 1 ? " is" : "s are"} hidden
        </p>
      )}
      {!shown.length && <p className="pt-2 text-sm">No videos in this playlist yet</p>}
      <div className="flex flex-col gap-4 pb-10">
        {shown.map((video, i) => {
          const href = `/watch?v=${video.id}&list=${list}&index=${i + 1}`;
          return (
            <div
              key={video.id}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                if (dragging !== video.id) onDragOver(dragging, video.id);
              }}
              onDrop={(e) => e.preventDefault()}
              className={`group relative flex gap-3 pr-10 ${dragging === video.id ? "opacity-50" : ""}`}
            >
              {draggable && (
                <span
                  draggable
                  aria-label="Drag to reorder"
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", video.id);
                    const row = e.currentTarget.parentElement;
                    if (row) e.dataTransfer.setDragImage(row, 20, 20);
                    setDragging(video.id);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    onDragDone(video.id);
                  }}
                  className="absolute top-1/2 -left-8 grid size-8 -translate-y-1/2 cursor-grab place-items-center text-muted opacity-0 group-hover:opacity-100"
                >
                  <PlaylistIcon name="drag" className="size-5" />
                </span>
              )}
              <Link href={href} draggable={false} className="w-[200px] shrink-0 max-sm:w-[160px]">
                <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} rounded="rounded-lg" />
              </Link>
              <div className="min-w-0 flex-1 pt-0.5">
                <Link href={href} draggable={false} title={video.title}>
                  <h3 className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h3>
                </Link>
                <div className="mt-0.5 text-xs leading-[18px] text-muted">
                  <ChannelName channel={video.channel} />
                  <p className="flex items-center">
                    <Icon name="playSmall" size={12} className="mr-1 shrink-0" />
                    {formatCount(video.views)}
                    <span className="ml-2">{formatAgoShort(video.publishedAt, now)}</span>
                  </p>
                  {video.badge && <p className="font-medium">{video.badge}</p>}
                  {video.membersOnly && <MembersOnly className="mt-1" />}
                </div>
                {collab && video.addedBy && (
                  <span title={`Added by ${video.addedBy.name}`} className="mt-1.5 block w-fit">
                    <Avatar src={video.addedBy.avatar} name={video.addedBy.name} size={20} />
                  </span>
                )}
              </div>
              <EntryMenu
                video={video}
                kind={kind}
                title={title}
                own={own}
                removable={own || (member && video.mine)}
                signedIn={signedIn}
                onRemove={() => onRemove(video.id)}
                onMove={(to) => onMove(video.id, to)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
