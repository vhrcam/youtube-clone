"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { EmojiContext, type EmojiSet } from "@/components/watch/emoji";
import { SortIcon } from "@/components/watch/icons";
import { loadComments, postComment } from "@/lib/actions/comments";
import { canModerate } from "@/lib/actions/community";
import type { CommentItem, CommentSort, Target } from "@/lib/comments";
import { formatCount } from "@/lib/format";
import type { ChannelRef } from "@/lib/session";
import { type CommentMode, WAITS } from "@/lib/videoOptions";
import Comment from "./Comment";
import Composer from "./Composer";
import { CommentsContext, type CommentsEnv, LINE } from "./context";

type Props = {
  videoId?: string;
  postId?: string;
  count: number;
  mode?: CommentMode;
  owner: ChannelRef;
  me: { signedIn: boolean; name: string | null; channel: ChannelRef | null };
  panel?: { onClose: () => void };
  onCount?: (count: number) => void;
  restricted?: boolean;
  emoji?: EmojiSet;
  sort?: CommentSort;
};

function Provide({ env, emoji, children }: { env: CommentsEnv; emoji?: EmojiSet; children: React.ReactNode }) {
  return (
    <EmojiContext value={emoji ?? null}>
      <CommentsContext value={env}>{children}</CommentsContext>
    </EmojiContext>
  );
}

type Limit = { block: "subscribe" | "wait" | "join"; wait: number };

const limitText = ({ block, wait }: Limit) =>
  block === "join" ? "Only channel members can comment." : wait ? `Only people subscribed for ${WAITS.find(([ms]) => ms === wait)?.[1]} or longer can comment.` : "Only subscribers can comment.";

const SORTS: [CommentSort, string, string][] = [
  ["top", "Top", "Show featured comments"],
  ["newest", "Newest", "Show recent comments, including potential spam"],
];

export function Spinner() {
  return (
    <div className="flex justify-center py-4">
      <svg viewBox="0 0 32 32" className="size-8 animate-spin text-muted [animation-duration:1.2s]" aria-label="Loading">
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="60 100" />
      </svg>
    </div>
  );
}

export default function Comments({ videoId, postId, count: initialCount, mode = "on", owner, me, panel, onCount, restricted = false, emoji, sort: initialSort = "top" }: Props) {
  const [sort, setSort] = useState<CommentSort>(initialSort);
  const [items, setItems] = useState<CommentItem[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [count, setCount] = useState(initialCount);
  const [created, setCreated] = useState<ChannelRef | null>(null);
  const [version, setVersion] = useState(0);
  const [stamp, setStamp] = useState(0);
  const [visible, setVisible] = useState(false);
  const [menu, setMenu] = useState(false);
  const [highlight, setHighlight] = useState<CommentItem[]>([]);
  const [moderator, setModerator] = useState(false);
  const [limit, setLimit] = useState<Limit | null>(null);
  const [asking, setAsking] = useState<HTMLElement | null>(null);
  const [sortedFor, setSortedFor] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const lc = useSearchParams().get("lc");
  const linked = lc && sortedFor !== lc ? lc : null;
  const root = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const channel = me.channel ?? created;
  const inPanel = Boolean(panel);
  const target = useMemo<Target>(() => (postId ? { kind: "post", id: postId } : { kind: "video", id: videoId! }), [postId, videoId]);

  const env = useMemo<CommentsEnv>(
    () => ({
      target,
      link: (c: CommentItem) => {
        const id = c.parentId ? `${c.parentId}.${c.id}` : c.id;
        return target.kind === "post" ? `/post/${target.id}?lc=${id}` : `/watch?v=${target.id}&lc=${id}`;
      },
      highlight,
      now,
      signedIn: me.signedIn,
      viewerName: me.name,
      channel,
      owner,
      isOwner: channel?.id === owner.id,
      moderator: channel?.id === owner.id || moderator,
      closed: mode === "paused" || limit !== null,
      askSignIn: (at) => setAsking((now) => (now === at ? null : at)),
      ensureChannel: async () => {
        if (channel) return true;
        const made = await openCreateChannel();
        if (made) setCreated(made);
        return Boolean(made);
      },
      changeCount: (delta) => setCount((c) => Math.max(0, c + delta)),
      reload: () => setVersion((v) => v + 1),
    }),
    [target, highlight, now, me.signedIn, me.name, channel, owner, moderator, mode, limit],
  );

  useEffect(() => {
    if (!channel || channel.id === owner.id) return;
    let live = true;
    canModerate(owner.id).then((yes) => live && setModerator(yes));
    return () => {
      live = false;
    };
  }, [channel, owner.id]);

  useEffect(() => {
    const onSubscribe = (e: Event) => {
      const { channelId, notify } = (e as CustomEvent<{ channelId: string; notify: string | null }>).detail;
      if (channelId === owner.id) setLimit((l) => (!l || l.block === "join" ? l : !notify ? { ...l, block: "subscribe" } : l.wait ? { ...l, block: "wait" } : null));
    };
    window.addEventListener("yt:subscription", onSubscribe);
    return () => window.removeEventListener("yt:subscription", onSubscribe);
  }, [owner.id]);

  useEffect(() => {
    const onThanks = (e: Event) => {
      const { videoId: id, item } = (e as CustomEvent<{ videoId: string; item: CommentItem }>).detail;
      if (target.kind !== "video" || target.id !== id) return;
      setItems((list) => (list ? [item, ...list.filter((c) => c.id !== item.id)] : list));
      setCount((c) => c + 1);
    };
    window.addEventListener("yt:super-thanks", onThanks);
    return () => window.removeEventListener("yt:super-thanks", onThanks);
  }, [target]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: "400px" });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || mode === "off" || restricted) return;
    let live = true;
    loadComments(target, sort, null, linked).then((page) => {
      if (!live) return;
      const top = page.highlight[0];
      setHighlight(page.highlight);
      setLimit(page.limit);
      setItems(top ? [top, ...page.items.filter((c) => c.id !== top.id)] : page.items);
      setStamp((n) => n + 1);
      setNext(page.next);
    });
    return () => {
      live = false;
    };
  }, [visible, mode, restricted, target, sort, version, linked]);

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
      { root: list.current, rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [next, target, sort, inPanel]);

  useEffect(() => {
    onCount?.(count);
  }, [count, onCount]);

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

  const sorts = SORTS.map(([value, title, text]) => (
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
        setSortedFor(lc);
        setSort(value);
      }}
    >
      <span className="block text-[15px] leading-[22px]">{title}</span>
      <span className="block text-xs leading-[18px] text-muted">{text}</span>
    </button>
  ));

  const stopped = (text: string) => (
    <>
      {text}{" "}
      <a href="https://support.google.com/youtube/answer/9706180" target="_blank" rel="noreferrer" className="text-blue">
        Learn more
      </a>
    </>
  );
  const notice = restricted ? "Restricted Mode has hidden comments for this video." : mode === "off" ? stopped("Comments are turned off.") : null;
  const closed = mode === "paused" ? "Comments are paused." : limit && limitText(limit);
  const composer = (size: 36 | 24) =>
    closed ? (
      <p className="text-sm leading-5">{stopped(closed)}</p>
    ) : (
      <Composer size={size} placeholder="Add a comment..." submit="Comment" onSubmit={post} />
    );

  const thread = (item: CommentItem, size: 36 | 24) => (
    <div key={`${item.id}:${stamp}`} className="mb-4">
      <Comment item={item} size={size} top onRemoved={removed} onPosted={(c) => setItems((list) => [c, ...(list ?? [])])} />
    </div>
  );

  const signInCard = asking && <SignInCard anchor={asking} title="Want to join the conversation?" text="Sign in to continue" onClose={() => setAsking(null)} />;

  if (panel)
    return (
      <Provide env={env} emoji={emoji}>
        {signInCard}
        <div ref={root} className="flex h-full flex-col">
          <div className={`flex h-[57px] shrink-0 items-center border-b pr-2 pl-4 ${LINE}`}>
            <h2 className="text-xl leading-7 font-bold">Comments</h2>
            {!notice && <span className="ml-2 text-base leading-[22px] text-muted">{formatCount(count)}</span>}
            <div className="ml-auto flex items-center">
              {!notice && (
                <div ref={menuRef} className="relative">
                  <button
                    aria-label="Sort comments"
                    aria-haspopup="menu"
                    aria-expanded={menu}
                    className="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press"
                    onClick={() => setMenu(!menu)}
                  >
                    <SortIcon className="size-6" />
                  </button>
                  {menu && <MenuPanel className="top-10 right-0 w-[296px]">{sorts}</MenuPanel>}
                </div>
              )}
              <button aria-label="Close" className="ml-1 grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press" onClick={panel.onClose}>
                <Icon name="close" />
              </button>
            </div>
          </div>
          {notice ? (
            <p className="px-4 py-6 text-sm leading-5">{notice}</p>
          ) : (
            <>
              <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-4 pt-4">
                {items === null ? <Spinner /> : items.map((item) => thread(item, 24))}
                <div ref={sentinel} />
                {next && <Spinner />}
              </div>
              <div className={`shrink-0 border-t px-4 py-3 ${LINE}`}>
                {composer(24)}
              </div>
            </>
          )}
        </div>
      </Provide>
    );

  if (notice)
    return (
      <div ref={root} className="mt-10 mb-6 text-center text-sm leading-5">
        {notice}
      </div>
    );

  return (
    <Provide env={env} emoji={emoji}>
      {signInCard}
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
            {menu && <MenuPanel className="top-10 left-0 w-[296px]">{sorts}</MenuPanel>}
          </div>
        </div>
        <div className="mt-6 mb-8">
          {composer(36)}
        </div>
        {items === null ? visible && <Spinner /> : items.map((item) => thread(item, 36))}
        <div ref={sentinel} />
        {next && <Spinner />}
      </div>
    </Provide>
  );
}
