"use client";

import Link from "next/link";
import { type Ref, useState } from "react";
import Avatar from "@/components/Avatar";
import { CollabNames } from "@/components/channel/Collaborators";
import { Icon } from "@/components/icons";
import { MenuDivider, MenuItem, PopMenu } from "@/components/Menu";
import AccessBadge from "@/components/video/AccessBadge";
import Thumbnail from "@/components/video/Thumbnail";
import VideoStats from "@/components/video/VideoStats";
import { addToQueue, openSave, openShare, saveToWatchLater } from "@/components/watch/events";
import { SortIcon } from "@/components/watch/icons";
import { formatCount } from "@/lib/format";
import type { PlaylistEntry, PlaylistKind, PlaylistSort } from "@/lib/playlists";
import { PlaylistIcon } from "./icons";
import { SORTS } from "./labels";

const ORDERS: [PlaylistSort, string][] = [
  ["published_new", "Latest"],
  ["published_old", "Oldest"],
  ["popular", "Popular"],
];

export function sorted(items: PlaylistEntry[], sort: PlaylistSort) {
  const by: Record<PlaylistSort, (a: PlaylistEntry, b: PlaylistEntry) => number> = {
    manual: () => 0,
    votes: (a, b) => b.score - a.score || b.votedAt - a.votedAt,
    added_new: (a, b) => b.addedAt - a.addedAt,
    added_old: (a, b) => a.addedAt - b.addedAt,
    popular: (a, b) => b.views - a.views,
    published_new: (a, b) => b.publishedAt - a.publishedAt,
    published_old: (a, b) => a.publishedAt - b.publishedAt,
  };
  return [...items].sort((a, b) => by[sort](a, b) || a.position - b.position);
}

function Votes({ video, allowed, onVote }: { video: PlaylistEntry; allowed: boolean; onVote: (value: number) => void }) {
  const faded = allowed ? "" : "text-[#909090] dark:text-[#717171]";
  const arrow = (value: 1 | -1, name: string) => {
    const on = video.vote === value;
    return (
      <button
        aria-label={name}
        aria-pressed={on}
        disabled={!allowed}
        onClick={() => onVote(on ? 0 : value)}
        className={`grid size-8 place-items-center rounded-full ${allowed ? "hover:bg-hover active:bg-press" : "cursor-default"}`}
      >
        <PlaylistIcon name={on ? "voted" : "vote"} className={`size-5 ${value < 0 ? "rotate-180" : ""}`} />
      </button>
    );
  };
  return (
    <div className={`-ml-1.5 flex items-center ${faded}`}>
      {arrow(1, "Upvote")}
      <span className="mx-2 text-sm leading-5">{video.score < 0 ? `-${formatCount(-video.score)}` : formatCount(video.score)}</span>
      {arrow(-1, "Downvote")}
    </div>
  );
}

function EntryMenu({
  video,
  kind,
  title,
  movable,
  removable,
  signedIn,
  onRemove,
  onMove,
}: {
  video: PlaylistEntry;
  kind: PlaylistKind;
  title: string;
  movable: boolean;
  removable: boolean;
  signedIn: boolean;
  onRemove: () => void;
  onMove: (to: "top" | "bottom") => void;
}) {
  return (
    <PopMenu button="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press" className="absolute -top-1.5 right-0">
      <MenuItem icon={<Icon name="playlists" />} onClick={() => addToQueue(video.id)}>
        Add to queue
      </MenuItem>
      {signedIn && kind !== "watch_later" && (
        <MenuItem icon={<Icon name="watchLater" />} onClick={() => saveToWatchLater(video.id)}>
          Save to Watch later
        </MenuItem>
      )}
      <MenuItem icon={<Icon name="playlists" />} onClick={() => openSave(video.id, video.kids)}>
        Save to playlist
      </MenuItem>
      {removable && (
        <MenuItem icon={<Icon name="trash" />} onClick={onRemove}>
          {`Remove from ${title}`}
        </MenuItem>
      )}
      <MenuDivider />
      <MenuItem icon={<Icon name="upload" />} onClick={() => openShare(video.id)}>
        Share
      </MenuItem>
      {movable && (
        <>
          <MenuDivider />
          <MenuItem icon={<PlaylistIcon name="top" />} onClick={() => onMove("top")}>
            Move to top
          </MenuItem>
          <MenuItem icon={<PlaylistIcon name="bottom" />} onClick={() => onMove("bottom")}>
            Move to bottom
          </MenuItem>
        </>
      )}
    </PopMenu>
  );
}

export default function PlaylistEntries({
  items,
  list,
  kind,
  podcast,
  title,
  own,
  collab,
  member,
  ranked,
  canVote,
  hidden,
  done,
  now,
  signedIn,
  sort,
  onSort,
  onVote,
  onRemove,
  onMove,
  onDragOver,
  onDragDone,
  ref,
}: {
  items: PlaylistEntry[];
  list: string;
  kind: PlaylistKind;
  podcast: boolean;
  title: string;
  own: boolean;
  collab: boolean;
  member: boolean;
  ranked: boolean;
  canVote: boolean;
  hidden: number;
  done: ReadonlySet<string> | null;
  now: number;
  signedIn: boolean;
  sort: PlaylistSort;
  onSort: (s: PlaylistSort) => void;
  onVote: (id: string, value: number) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, to: "top" | "bottom") => void;
  onDragOver: (dragged: string, over: string) => void;
  onDragDone: (id: string) => void;
  ref: Ref<HTMLDivElement>;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [order, setOrder] = useState(sort);
  const sortable = own && kind !== "liked";
  const movable = sortable && sort === "manual";
  const options = sortable ? SORTS.filter(([key]) => key !== "votes" || ranked) : ORDERS.some(([key]) => key === sort) ? ORDERS : [...ORDERS, [sort, "Creator provided"] as const];
  const active = sortable ? sort : order;

  return (
    <div className="min-w-0 flex-1 pt-4 max-[1096px]:px-8 max-[1096px]:pt-2 max-[600px]:px-4">
      {(sortable ? items.length > 1 : podcast && items.length > 0) && (
        <PopMenu
          label="Sort"
          icon={
            sortable ? (
              <>
                <SortIcon className="size-6" />
                Sort
              </>
            ) : (
              <>
                {options.find(([key]) => key === order)![1]}
                <Icon name="chevronDown" size={20} />
              </>
            )
          }
          button={
            sortable
              ? "flex h-9 items-center gap-2 rounded-full pr-4 pl-2 text-sm font-medium hover:bg-hover"
              : "flex h-8 items-center gap-1 rounded-lg bg-chip px-3 text-sm font-medium hover:bg-chip-hover"
          }
          align="left"
          className={`relative ${sortable ? "mb-2" : "mb-4"}`}
        >
          {options.map(([key, label]) => (
            <button
              key={key}
              role="menuitemradio"
              aria-checked={key === active}
              onClick={() => key !== active && (sortable ? onSort(key) : setOrder(key))}
              className={`flex h-12 w-full items-center px-4 text-left text-sm hover:bg-hover ${key === active ? "bg-chip" : ""}`}
            >
              {label}
            </button>
          ))}
        </PopMenu>
      )}
      {hidden > 0 && (
        <p className="mb-4 text-sm text-muted">
          {hidden === 1 ? "1 unavailable video is hidden" : `${hidden} unavailable videos are hidden`}
        </p>
      )}
      {!items.length && <p className="pt-2 text-sm">No videos in this playlist yet</p>}
      <div ref={ref} className="flex flex-col gap-4 pb-10 [overflow-anchor:none]">
        {(podcast && !sortable ? sorted(items, order) : items).map((video) => {
          const href = `/watch?v=${video.id}&list=${list}&index=${items.indexOf(video) + 1}`;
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
              {movable && (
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
              <Link href={href} draggable={false} className="w-[200px] shrink-0">
                <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} rounded="rounded-lg" />
              </Link>
              <div className="min-w-0 flex-1 pt-0.5">
                <Link href={href} draggable={false} title={video.title}>
                  <h3 translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h3>
                </Link>
                <div className="mt-0.5 text-xs leading-[18px] text-muted">
                  <CollabNames video={video} />
                  <VideoStats video={video} now={now} />
                  {video.badge && <p className="font-medium">{video.badge}</p>}
                  <AccessBadge video={video} className="mt-1" />
                  {done?.has(video.id) && (
                    <p className="mt-1 flex items-center gap-1 font-medium text-text">
                      <PlaylistIcon name="done" className="size-4" />
                      Complete
                    </p>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-3 empty:hidden">
                  {ranked && <Votes video={video} allowed={canVote} onVote={(value) => onVote(video.id, value)} />}
                  {collab && video.addedBy && (
                    <span title={`Added by ${video.addedBy.name}`}>
                      <Avatar src={video.addedBy.avatar} name={video.addedBy.name} size={20} />
                    </span>
                  )}
                </div>
              </div>
              <EntryMenu
                video={video}
                kind={kind}
                title={title}
                movable={movable}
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
