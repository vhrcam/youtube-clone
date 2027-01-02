"use client";

import { type ComponentProps, useRef, useState } from "react";
import type Comments from "@/components/comments/Comments";
import { useFinished } from "@/components/player/finished";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { movePlaylistEntry, removePlaylistEntry, restorePlaylistEntry, setPlaylistSort, votePlaylistEntry } from "@/lib/actions/playlists";
import type { PlaylistDetail, PlaylistEntry, PlaylistSort } from "@/lib/playlists";
import { glide } from "./glide";
import PlaylistEntries, { sorted } from "./PlaylistEntries";
import PlaylistHeader from "./PlaylistHeader";

const numbered = (items: PlaylistEntry[]) => items.map((v, position) => ({ ...v, position }));

export type CourseComments = Omit<ComponentProps<typeof Comments>, "panel">;
type Props = { playlist: PlaylistDetail; entries: PlaylistEntry[]; finished?: string[]; comments?: CourseComments; now: number; signedIn: boolean };

export default function PlaylistView({ playlist, entries, finished, comments, now, signedIn }: Props) {
  const [items, setItems] = useState(entries);
  const [sort, setSort] = useState(playlist.sort);
  const [signIn, setSignIn] = useState(false);
  const rows = useRef<HTMLDivElement>(null);
  const seen = useFinished(finished ?? [], now);
  const done = finished ? seen : null;
  const course = done && {
    done: items.filter((v) => done.has(v.id)).length,
    next: items.find((v) => !done.has(v.id))?.id,
    started: items.some((v) => v.progress || done.has(v.id)),
    seconds: items.reduce((total, v) => total + v.duration, 0),
  };

  const remove = async (id: string) => {
    const before = items;
    setItems(items.filter((v) => v.id !== id));
    const result = await removePlaylistEntry(playlist.id, id);
    if (!result) {
      setItems(before);
      return toast("Something went wrong");
    }
    const at = before.findIndex((v) => v.id === id);
    const undo = async () => {
      if (!(await restorePlaylistEntry(playlist.id, id).catch(() => false))) return toast("Something went wrong");
      setItems((list) => (list.some((v) => v.id === id) ? list : sorted([...list.slice(0, at), before[at], ...list.slice(at)], sort)));
    };
    toast(`Removed from ${result.title}`, { action: { label: "Undo", onClick: () => void undo() } });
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
    if (await setPlaylistSort(playlist.id, next).catch(() => false)) return;
    setSort(sort);
    setItems(items);
    toast("Something went wrong");
  };

  const vote = async (id: string, value: number) => {
    if (!signedIn) return setSignIn(true);
    const from = items.findIndex((v) => v.id === id);
    const old = items[from];
    const cast = (vote: number, votedAt: number) => (list: PlaylistEntry[]) =>
      sorted(list.map((v) => (v.id === id ? { ...v, vote, votedAt, score: v.score - v.vote + vote } : v)), sort);
    const next = cast(value, Date.now());
    const to = next(items).findIndex((v) => v.id === id);
    const row = rows.current?.children[from];
    const saved = votePlaylistEntry(playlist.id, id, value).catch(() => false);
    await glide(rows.current, from, to, () => setItems(next));
    const { top, bottom } = row?.getBoundingClientRect() ?? { top: 0, bottom: 0 };
    const spots = Math.abs(from - to);
    if (spots && (top < 0 || bottom > innerHeight)) toast(`Video moved ${to < from ? "up" : "down"} ${spots} spot${spots === 1 ? "" : "s"}`);
    if (await saved) return;
    setItems(cast(old.vote, old.votedAt));
    toast("Something went wrong");
  };

  return (
    <div className="min-[1096px]:flex min-[1096px]:gap-9 min-[1096px]:pt-6 min-[1096px]:pr-8 min-[1096px]:pl-6">
      <style href="yt-playlist-vote" precedence="default">
        {`::view-transition-old(.playlist-vote){animation:vote-out .4s ease-out .1s}::view-transition-new(.playlist-vote){animation:vote-in .4s ease-in .1s}@keyframes vote-in{0%{opacity:1}}@keyframes vote-out{to{opacity:0}}`}
      </style>
      <PlaylistHeader
        playlist={playlist}
        count={items.length}
        first={items[0] ? { id: items[0].id, thumbnail: items[0].thumbnail } : null}
        ids={items.map((v) => v.id)}
        course={course}
        comments={comments}
        now={now}
        signedIn={signedIn}
      />
      <PlaylistEntries
        ref={rows}
        items={items}
        list={playlist.id}
        kind={playlist.kind}
        podcast={playlist.format === "podcast"}
        title={playlist.title}
        own={playlist.own}
        collab={playlist.collab.on || playlist.collab.people.length > 0}
        member={playlist.collab.member}
        ranked={playlist.ranked}
        canVote={playlist.canVote}
        hidden={playlist.hidden}
        done={done}
        now={now}
        signedIn={signedIn}
        sort={sort}
        onSort={changeSort}
        onVote={vote}
        onRemove={remove}
        onMove={move}
        onDragOver={dragOver}
        onDragDone={dragDone}
      />
      {signIn && <SignInCard title="Want to vote on this video?" text="Sign in to make your opinion count." onClose={() => setSignIn(false)} />}
    </div>
  );
}
