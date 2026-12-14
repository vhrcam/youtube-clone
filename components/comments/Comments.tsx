"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { SortIcon } from "@/components/watch/icons";
import { loadComments, postComment } from "@/lib/actions/comments";
import type { CommentItem, CommentSort, Target } from "@/lib/comments";
import type { ChannelRef } from "@/lib/session";
import Comment from "./Comment";
import Composer from "./Composer";
import { CommentsContext, type CommentsEnv } from "./context";

type Props = {
  videoId?: string;
  postId?: string;
  count: number;
  mode?: "on" | "hold_some" | "hold_all" | "off";
  owner: ChannelRef;
  me: { signedIn: boolean; name: string | null; channel: ChannelRef | null };
};

const SORTS: [CommentSort, string, string][] = [
  ["top", "Top", "Show featured comments"],
  ["newest", "Newest", "Show recent comments, including potential spam"],
];

function Spinner() {
  return (
    <div className="flex justify-center py-4">
      <svg viewBox="0 0 32 32" className="size-8 animate-spin text-muted [animation-duration:1.2s]" aria-label="Loading">
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="60 100" />
      </svg>
    </div>
  );
}

export default function Comments({ videoId, postId, count: initialCount, mode = "on", owner, me }: Props) {
  const [sort, setSort] = useState<CommentSort>("top");
  const [items, setItems] = useState<CommentItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [count, setCount] = useState(initialCount);
  const [created, setCreated] = useState<ChannelRef | null>(null);
  const [version, setVersion] = useState(0);
  const [stamp, setStamp] = useState(0);
  const [visible, setVisible] = useState(false);
  const [menu, setMenu] = useState(false);
  const [now] = useState(() => Date.now());
  const root = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const channel = me.channel ?? created;
  const target = useMemo<Target>(() => (postId ? { kind: "post", id: postId } : { kind: "video", id: videoId! }), [postId, videoId]);

  const env = useMemo<CommentsEnv>(
    () => ({
      target,
      link: (id: string) => (target.kind === "post" ? `/post/${target.id}?lc=${id}` : `/watch?v=${target.id}&lc=${id}`),
      now,
      signedIn: me.signedIn,
      viewerName: me.name,
      channel,
      owner,
      isOwner: channel?.id === owner.id,
      ensureChannel: async () => {
        if (channel) return true;
        const made = await openCreateChannel();
        if (made) setCreated(made);
        return Boolean(made);
      },
      changeCount: (delta) => setCount((c) => Math.max(0, c + delta)),
      reload: () => setVersion((v) => v + 1),
    }),
    [target, now, me.signedIn, me.name, channel, owner],
  );

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: "400px" });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || mode === "off") return;
    let live = true;
    loadComments(target, sort, null).then((page) => {
      if (!live) return;
      setItems(page.items);
      setStamp(version);
      setNext(page.next);
    });
    return () => {
      live = false;
    };
  }, [visible, mode, target, sort, version]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loading.current) return;
        loading.current = true;
        loadComments(target, sort, next)
          .then((page) => {
            setItems((list) => [...(list ?? []), ...page.items.filter((c) => !list?.some((d) => d.id === c.id))]);
            setNext(page.next);
          })
          .finally(() => (loading.current = false));
      },
      { rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [next, target, sort]);

  const post = async (text: string) => {
    let result = await postComment(target, text, null);
    if (result && "needsChannel" in result) {
      if (!(await env.ensureChannel())) return false;
      result = await postComment(target, text, null);
    }
    if (!result || "needsChannel" in result) return false;
    const item = result.item;
    setItems((list) => [item, ...(list ?? [])]);
    if (!item.held) setCount((c) => c + 1);
    return true;
  };

  const removed = (item: CommentItem) => {
    setItems((list) => list?.filter((c) => c.id !== item.id) ?? null);
    if (!item.held) setCount((c) => Math.max(0, c - 1 - item.replies));
  };

  if (mode === "off")
    return (
      <div ref={root} className="mt-6 mb-6 text-sm leading-5">
        Comments are turned off.{" "}
        <Link href="/unavailable" className="text-blue">
          Learn more
        </Link>
      </div>
    );

  return (
    <CommentsContext value={env}>
      <div ref={root} className="mt-6">
        <div className="flex items-center">
          <h2 className="text-xl leading-7 font-bold">
            {count.toLocaleString("en-US")} {count === 1 ? "Comment" : "Comments"}
          </h2>
          <div ref={menuRef} className="relative ml-8">
            <button aria-haspopup="menu" aria-expanded={menu} className="flex h-9 items-center gap-2 text-sm leading-[22px] font-medium" onClick={() => setMenu(!menu)}>
              <SortIcon className="size-6" />
              Sort by
            </button>
            {menu && (
              <MenuPanel className="top-10 left-0 w-[296px]">
                {SORTS.map(([value, title, text]) => (
                  <button
                    key={value}
                    role="menuitemradio"
                    aria-checked={sort === value}
                    className={`block w-full px-4 py-3 text-left hover:bg-hover ${sort === value ? "bg-hover" : ""}`}
                    onClick={() => {
                      setMenu(false);
                      if (sort === value) return;
                      setItems(null);
                      setNext(null);
                      setSort(value);
                    }}
                  >
                    <span className="block text-[15px] leading-[22px]">{title}</span>
                    <span className="block text-xs leading-[18px] text-muted">{text}</span>
                  </button>
                ))}
              </MenuPanel>
            )}
          </div>
        </div>
        <div className="mt-6 mb-8">
          <Composer size={36} placeholder="Add a comment..." submit="Comment" onSubmit={post} />
        </div>
        {items === null ? (
          visible && <Spinner />
        ) : (
          items.map((item) => (
            <div key={`${item.id}:${stamp}`} className="mb-4">
              <Comment item={item} size={36} onRemoved={removed} onPosted={(c) => setItems((list) => [c, ...(list ?? [])])} />
            </div>
          ))
        )}
        <div ref={sentinel} />
        {next && <Spinner />}
      </div>
    </CommentsContext>
  );
}
