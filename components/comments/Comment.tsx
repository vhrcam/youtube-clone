"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { Linkified } from "@/components/watch/Description";
import {
  ChevronDownIcon,
  CommentDislikeFilledIcon,
  CommentDislikeIcon,
  CommentLikeFilledIcon,
  CommentLikeIcon,
  DeleteIcon,
  EditIcon,
  HeartFilledIcon,
  HeartIcon,
  MoreVertIcon,
  PinIcon,
  VerifiedIcon,
} from "@/components/watch/icons";
import Modal from "@/components/watch/Modal";
import { EmojiText } from "@/components/watch/emoji";
import { MemberBadge } from "@/components/watch/Supers";
import { heart, loadReplies, pin, postComment, reactComment, removeComment, updateComment } from "@/lib/actions/comments";
import { hideCommentAuthor } from "@/lib/actions/community";
import type { CommentItem } from "@/lib/comments";
import { formatAgo, formatCount } from "@/lib/format";
import Composer from "./Composer";
import { LINE, useComments } from "./context";
import SuperThanksChip, { thanksColor } from "./SuperThanksChip";

type Props = { item: CommentItem; size: 36 | 24; top?: boolean; onRemoved: (item: CommentItem) => void; onPosted: (item: CommentItem) => void };

function Text({ text, amount, author, member, links }: { text: string; amount: number | null; author: string; member: boolean; links: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [clamped, setClamped] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current!;
    setClamped(el.scrollHeight > el.clientHeight + 1);
  }, [text]);

  return (
    <>
      <div ref={ref} translate="no" className={`mt-1 text-sm leading-5 break-words whitespace-pre-wrap ${open ? "" : "line-clamp-4"}`}>
        {amount != null && <SuperThanksChip amount={amount} className="mr-[5px]" />}
        <EmojiText text={text} author={author} member={member} render={(part) => <Linkified text={part} links={links} />} />
      </div>
      {(clamped || open) && (
        <button className="mt-1 text-sm leading-5 font-medium text-muted" onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}

function Confirm({ title, text, action, onCancel, onConfirm }: { title: string; text: string; action: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal label={title} onClose={onCancel} className="w-[400px] px-6 pt-6 pb-4">
      <h2 className="text-base leading-[22px]">{title}</h2>
      <p className="mt-4 text-sm leading-5 text-muted">{text}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="h-9 rounded-full px-4 text-sm font-medium hover:bg-chip-hover" onClick={onCancel}>
          Cancel
        </button>
        <button className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover" onClick={onConfirm}>
          {action}
        </button>
      </div>
    </Modal>
  );
}

const unique = (list: CommentItem[]) => list.filter((c, i) => list.findIndex((d) => d.id === c.id) === i);

export default function Comment({ item: initial, size, top, onRemoved, onPosted }: Props) {
  const env = useComments();
  const [item, setItem] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"delete" | "pin" | null>(null);
  const [loaded, setLoaded] = useState<CommentItem[]>([]);
  const [mine, setMine] = useState<CommentItem[]>(() => {
    const linked = env.highlight[env.highlight.findIndex((c) => c.id === initial.id) + 1];
    return linked && linked.parentId === initial.id ? [linked] : [];
  });
  const [next, setNext] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const author = item.author;
  const isAuthor = env.channel?.id === author.id;
  const byOwner = author.id === env.owner.id;
  const topLevel = top ?? size === 36;
  const shown = expanded ? unique([...loaded, ...mine]) : mine;
  const toggle = !expanded ? item.replies > mine.length : Boolean(next);
  const thread = shown.length > 0 || toggle;
  const line = size / 2;
  const lit = env.highlight.at(-1)?.id;
  const tint = item.superAmount != null ? thanksColor(item.superAmount).tint : null;
  const pad = tint ? 8 : 0;

  const react = (value: 1 | -1, at: HTMLElement) => {
    if (!env.signedIn) return env.askSignIn(at);
    const v = item.reaction === value ? 0 : value;
    const before = item;
    setItem({ ...item, reaction: v, likes: item.likes - (item.reaction === 1 ? 1 : 0) + (v === 1 ? 1 : 0) });
    reactComment(item.id, v).catch(() => setItem(before));
  };

  const toggleHeart = () => {
    const on = !item.hearted;
    setItem({ ...item, hearted: on });
    heart(item.id, on).catch(() => setItem({ ...item, hearted: !on }));
  };

  const more = async () => {
    setBusy(true);
    const page = await loadReplies(item.id, expanded ? next : null).catch(() => null);
    setBusy(false);
    if (!page) return;
    setLoaded((list) => unique([...list, ...page.items]));
    setNext(page.next);
    setExpanded(true);
  };

  const added = (reply: CommentItem) => {
    if (reply.parentId !== item.id) return onPosted(reply);
    setMine((list) => [...list, reply]);
    if (!reply.held) {
      setItem((i) => ({ ...i, replies: i.replies + 1 }));
      env.changeCount(1);
    }
  };

  const removed = (reply: CommentItem) => {
    setLoaded((list) => list.filter((c) => c.id !== reply.id));
    setMine((list) => list.filter((c) => c.id !== reply.id));
    if (!reply.held) {
      setItem((i) => ({ ...i, replies: Math.max(0, i.replies - 1) }));
      env.changeCount(-1 - reply.replies);
    }
  };

  const sendReply = async (text: string) => {
    let result = await postComment(env.target, text, item.id);
    if (result && "needsChannel" in result) {
      if (!(await env.ensureChannel())) return false;
      result = await postComment(env.target, text, item.id);
    }
    if (!result || "needsChannel" in result) return false;
    setReplying(false);
    added(result.item);
    return true;
  };

  const saveEdit = async (text: string) => {
    const saved = await updateComment(item.id, text);
    if (saved === null) return false;
    setItem({ ...item, text: saved, edited: true });
    setEditing(false);
    return true;
  };

  const confirmDelete = async () => {
    setDialog(null);
    if (!(await removeComment(item.id))) return;
    onRemoved(item);
    toast("Comment deleted");
  };

  const togglePin = async () => {
    setDialog(null);
    const { error } = await pin(item.id, !item.pinned);
    if (error) toast(error);
    else env.reload();
  };

  const hideUser = async () => {
    const result = await hideCommentAuthor(item.id);
    if (result.error) return toast(result.error);
    onRemoved(item);
    toast("User hidden from channel", { action: { label: "Undo", onClick: () => void hideCommentAuthor(item.id, false) } });
  };

  const startReply = (at: HTMLElement) => {
    if (!env.signedIn) return env.askSignIn(at);
    setReplying(true);
  };

  const run = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };

  return (
    <div>
      {lit === item.id && <p className="mb-2 text-xs leading-[18px] font-medium text-muted">{item.parentId ? "Highlighted reply" : "Highlighted comment"}</p>}
      <div className={`group relative flex ${tint ? `-mt-2 -ml-2 rounded pt-2 pl-2 ${thread ? "" : "mb-2"}` : ""}`} style={tint ? { background: tint } : undefined}>
        {thread && <span className={`absolute bottom-0 border-l ${LINE}`} style={{ left: line + pad, top: size + 4 + pad }} />}
        <Link href={`/@${author.handle}`} className="relative shrink-0">
          <Avatar src={author.avatar} name={author.name} size={size} />
        </Link>
        <div className="ml-4 min-w-0 flex-1 pr-10">
          {item.pinned && (
            <div className="mb-0.5 flex items-center gap-1 text-xs leading-[18px] text-muted">
              <PinIcon className="size-4" />
              Pinned by <span translate="no">@{env.owner.handle}</span>
            </div>
          )}
          <div className="flex min-w-0 items-center gap-1 text-xs leading-[18px]">
            <Link translate="no" href={`/@${author.handle}`} className={`truncate font-medium ${byOwner ? "rounded-full bg-chip-hover px-1.5" : ""}`}>
              @{author.handle}
            </Link>
            {author.verified && <VerifiedIcon className="size-3 shrink-0 text-muted" />}
            <MemberBadge badge={item.badge} />
            <Link href={env.link(item)} className="shrink-0 text-muted hover:text-text">
              {formatAgo(item.createdAt, env.now)}
              {item.edited && " (edited)"}
            </Link>
          </div>
          {editing ? (
            <div className="mt-2">
              <Composer size={size} avatar={false} initial={item.text} submit="Save" autoFocus onCancel={() => setEditing(false)} onSubmit={saveEdit} />
            </div>
          ) : (
            <>
              <Text text={item.text} amount={item.superAmount} author={author.id} member={Boolean(item.badge)} links={item.links} />
              <div className="mt-1 -ml-2 flex h-8 items-center">
                <button
                  aria-label="Like this comment"
                  aria-pressed={item.reaction === 1}
                  className="grid size-8 place-items-center rounded-full hover:bg-chip active:bg-press"
                  onClick={(e) => react(1, e.currentTarget)}
                >
                  {item.reaction === 1 ? <CommentLikeFilledIcon className="size-[18px]" /> : <CommentLikeIcon className="size-[18px]" />}
                </button>
                {item.likes > 0 && <span className="pr-2 text-xs leading-[18px] text-muted">{formatCount(item.likes)}</span>}
                <button
                  aria-label="Dislike this comment"
                  aria-pressed={item.reaction === -1}
                  className="grid size-8 place-items-center rounded-full hover:bg-chip active:bg-press"
                  onClick={(e) => react(-1, e.currentTarget)}
                >
                  {item.reaction === -1 ? <CommentDislikeFilledIcon className="size-[18px]" /> : <CommentDislikeIcon className="size-[18px]" />}
                </button>
                {item.hearted ? (
                  <button
                    aria-label={`❤ by ${env.owner.name}`}
                    title={`❤ by ${env.owner.name}`}
                    disabled={!env.isOwner}
                    className="relative ml-1 grid size-8 place-items-center rounded-full enabled:hover:bg-chip"
                    onClick={toggleHeart}
                  >
                    <Avatar src={env.owner.avatar} name={env.owner.name} size={20} />
                    <HeartFilledIcon className="absolute right-0.5 bottom-0.5 size-3.5 fill-[#ff0033]" />
                  </button>
                ) : (
                  env.isOwner && (
                    <button aria-label="Heart" title="Heart" className="ml-1 grid size-8 place-items-center rounded-full hover:bg-chip" onClick={toggleHeart}>
                      <HeartIcon className="size-[18px]" />
                    </button>
                  )
                )}
                {!env.closed && (
                  <button className="ml-2 h-8 rounded-full px-3 text-xs font-medium hover:bg-chip active:bg-press" onClick={(e) => startReply(e.currentTarget)}>
                    Reply
                  </button>
                )}
              </div>
            </>
          )}
          {replying && (
            <div className="mt-2">
              <Composer
                size={24}
                placeholder="Add a reply..."
                submit="Reply"
                initial={topLevel ? "" : `@${author.handle} `}
                autoFocus
                onCancel={() => setReplying(false)}
                onSubmit={sendReply}
              />
            </div>
          )}
        </div>
        {!editing && (
          <div ref={menuRef} className={`absolute right-0 ${tint ? "top-2" : "top-0"} ${menu ? "" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"}`}>
            <button aria-label="Action menu" className="grid size-10 place-items-center rounded-full active:bg-press" onClick={() => setMenu(!menu)}>
              <MoreVertIcon className="size-6" />
            </button>
            {menu && (
              <MenuPanel className="top-10 right-0 w-max min-w-[160px]">
                {env.isOwner && topLevel && !item.held && (
                  <MenuItem icon={<PinIcon className="size-6" />} onClick={run(() => (item.pinned ? togglePin() : setDialog("pin")))}>
                    {item.pinned ? "Unpin" : "Pin"}
                  </MenuItem>
                )}
                {isAuthor && (
                  <MenuItem icon={<EditIcon className="size-6" />} onClick={run(() => setEditing(true))}>
                    Edit
                  </MenuItem>
                )}
                {(isAuthor || env.moderator) && (
                  <MenuItem icon={<DeleteIcon className="size-6" />} onClick={run(() => setDialog("delete"))}>
                    {isAuthor ? "Delete" : "Remove"}
                  </MenuItem>
                )}
                {!isAuthor && (
                  <MenuItem icon={<Icon name="flag" />} onClick={run(() => openReport({ commentId: item.id }))}>
                    Report
                  </MenuItem>
                )}
                {env.moderator && !isAuthor && !byOwner && (
                  <MenuItem icon={<Icon name="personRemove" />} onClick={run(() => void hideUser())}>
                    Hide user from channel
                  </MenuItem>
                )}
              </MenuPanel>
            )}
          </div>
        )}
      </div>

      {shown.map((reply, i) => (
        <div key={reply.id} className="relative pt-3" style={{ paddingLeft: line + 30 }}>
          {reply.id !== lit && <span className={`absolute top-0 h-6 w-[18px] rounded-bl-2xl border-b border-l ${LINE}`} style={{ left: line }} />}
          {(i < shown.length - 1 || toggle) && <span className={`absolute top-0 bottom-0 border-l ${LINE}`} style={{ left: line }} />}
          <Comment item={reply} size={24} onRemoved={removed} onPosted={added} />
        </div>
      ))}

      {toggle && (
        <div className="relative pt-1" style={{ paddingLeft: line + 18 }}>
          <span className={`absolute top-0 h-6 w-[18px] rounded-bl-2xl border-b border-l ${LINE}`} style={{ left: line }} />
          <button disabled={busy} className="flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium hover:bg-chip-hover active:bg-press" onClick={more}>
            {expanded ? "Show more replies" : item.replies === 1 ? "1 reply" : `${formatCount(item.replies)} replies`}
            <ChevronDownIcon className="size-6" />
          </button>
        </div>
      )}

      {dialog === "delete" && (
        <Confirm
          title={isAuthor ? "Delete comment" : "Remove comment"}
          text={isAuthor ? "Delete your comment permanently?" : "Remove this comment and its replies from your video?"}
          action={isAuthor ? "Delete" : "Remove"}
          onCancel={() => setDialog(null)}
          onConfirm={confirmDelete}
        />
      )}
      {dialog === "pin" && (
        <Confirm
          title="Pin this comment?"
          text="If you already pinned a comment, this will replace it. Your channel name will be displayed on the comment."
          action="Pin"
          onCancel={() => setDialog(null)}
          onConfirm={togglePin}
        />
      )}
    </div>
  );
}
