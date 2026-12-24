"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { movePlaylistEntry, removePlaylistEntry, setPlaylistSort } from "@/lib/actions/playlists";
import type { PlaylistDetail, PlaylistEntry, PlaylistSort } from "@/lib/playlists";
import PlaylistEntries, { sorted } from "./PlaylistEntries";
import PlaylistHeader from "./PlaylistHeader";

const numbered = (items: PlaylistEntry[]) => items.map((v, position) => ({ ...v, position }));

export default function PlaylistView({ playlist, entries, now, signedIn }: { playlist: PlaylistDetail; entries: PlaylistEntry[]; now: number; signedIn: boolean }) {
  const [items, setItems] = useState(entries);
  const [sort, setSort] = useState(playlist.sort);

  const remove = async (id: string) => {
    const before = items;
    setItems(items.filter((v) => v.id !== id));
    const result = await removePlaylistEntry(playlist.id, id);
    if (!result) {
      setItems(before);
      return toast("Something went wrong");
    }
    toast(`Removed from ${result.title}`);
  };

  const move = (id: string, to: "top" | "bottom") => {
    const video = items.find((v) => v.id === id);
    if (!video) return;
    const rest = items.filter((v) => v.id !== id);
    setItems(numbered(to === "top" ? [video, ...rest] : [...rest, video]));
    void movePlaylistEntry(playlist.id, id, to === "top" ? (rest[0]?.id ?? null) : null);
  };

  const dragOver = (dragged: string, over: string) =>
    setItems((list) => {
      const from = list.findIndex((v) => v.id === dragged);
      const to = list.findIndex((v) => v.id === over);
      if (from < 0 || to < 0 || from === to) return list;
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return numbered(next);
    });

  const dragDone = (id: string) => {
    const i = items.findIndex((v) => v.id === id);
    if (i >= 0) void movePlaylistEntry(playlist.id, id, items[i + 1]?.id ?? null);
  };

  const changeSort = async (next: PlaylistSort) => {
    setSort(next);
    setItems(sorted(items, next));
    if (await setPlaylistSort(playlist.id, next)) return;
    setSort(sort);
    setItems(items);
    toast("Something went wrong");
  };

  return (
    <div className="flex gap-9 pt-6 pr-8 pl-6 max-[1000px]:flex-col max-[1000px]:gap-6 max-[1000px]:pr-6">
      <PlaylistHeader
        playlist={playlist}
        count={items.length}
        first={items[0] ? { id: items[0].id, thumbnail: items[0].thumbnail } : null}
        ids={items.map((v) => v.id)}
        signedIn={signedIn}
      />
      <PlaylistEntries
        items={items}
        list={playlist.id}
        kind={playlist.kind}
        title={playlist.title}
        own={playlist.own}
        collab={playlist.collab.on || playlist.collab.people.length > 0}
        member={playlist.collab.member}
        hidden={playlist.hidden}
        now={now}
        signedIn={signedIn}
        sort={sort}
        onSort={changeSort}
        onRemove={remove}
        onMove={move}
        onDragOver={dragOver}
        onDragDone={dragDone}
      />
    </div>
  );
}
