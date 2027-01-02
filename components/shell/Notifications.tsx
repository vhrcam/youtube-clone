"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { PlayMark } from "@/components/Logo";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openedFrom } from "@/components/player/tracking";
import { hideNotification, markAllSeen, markRead } from "@/lib/actions/notifications";
import { CHANNEL_NEWS } from "@/lib/channelNews";
import { NEWS, newsLink } from "@/lib/copyrightTypes";
import { formatAgo } from "@/lib/format";
import type { NotificationItem, NotificationType } from "@/lib/notifications";
import useTitleCount from "./useTitleCount";

const FROM_SUBSCRIPTIONS: NotificationType[] = ["upload", "live", "premiere_upcoming", "members_upload", "members_first"];

function message(n: NotificationItem) {
  const who = n.actor?.name ?? "Someone";
  const handle = n.actor ? `@${n.actor.handle}` : who;
  const quote = n.comment ? `"${n.comment.text}"` : "";
  switch (n.type) {
    case "upload":
      return `${who} uploaded: ${n.video?.title ?? ""}`;
    case "members_upload":
      return `${who} uploaded for members: ${n.video?.title ?? ""}`;
    case "members_first":
      return `${who} uploaded for members first: ${n.video?.title ?? ""}`;
    case "post":
      return `${who} posted: ${n.post?.text ?? ""}`;
    case "premiere_upcoming":
      return `Upcoming premiere from ${who}: ${n.video?.title ?? ""}`;
    case "premiere_soon":
      return `Reminder: ${who} premieres in 30 minutes: ${n.video?.title ?? ""}`;
    case "live_soon":
      return `Reminder: ${who} goes live in 30 minutes: ${n.video?.title ?? ""}`;
    case "premiere":
      return `${who} is premiering now: ${n.video?.title ?? ""}`;
    case "live":
      return `🔴 ${who} is live now: ${n.video?.title ?? ""}`;
    case "comment_reply":
      return `${handle} replied: ${quote}`;
    case "comment_heart":
      return `${who} hearted your comment: ${quote}`;
    case "comment_pin":
      return `${who} pinned your comment: ${quote}`;
    case "comment_mention":
      return `${handle} mentioned you: ${quote}`;
    case "post_mention":
      return `${handle} mentioned you in a post: ${n.post?.text ?? ""}`;
    case "video_mention":
      return `${handle} mentioned you in a video: ${n.video?.title ?? ""}`;
    case "membership_gift":
      return `${who} gifted you a channel membership. Enjoy your member perks for 1 month!`;
    case "channel_invite":
      return `${who} invited you to help manage their channel`;
    case "family_invite":
      return `${who} invited you to join their family group`;
    case "family_joined":
      return `${who} joined your family group`;
    case "private_video":
      return `${who} shared a private video with you: ${n.video?.title ?? ""}`;
    case "video_comment":
      return n.post ? `${handle} commented on your post: ${quote}` : n.course ? `${handle} commented on your course: ${quote}` : `${handle} commented: ${quote}`;
    default:
      if (n.type in CHANNEL_NEWS) return CHANNEL_NEWS[n.type].text;
      return n.type in NEWS ? NEWS[n.type](who, n.video?.title ?? "") : `${handle} commented: ${quote}`;
  }
}

function Row({ n, now, onOpen, onHide }: { n: NotificationItem; now: number; onOpen: () => void; onHide: () => void }) {
  const [menu, setMenu] = useState(false);
  const close = useCallback(() => setMenu(false), []);
  const ref = useDismiss<HTMLDivElement>(menu, close);
  const image = n.video?.thumbnail ?? n.post?.image ?? n.course?.thumbnail;
  return (
    <div role="link" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && onOpen()} className="group relative flex cursor-pointer items-start gap-4 py-4 pr-2 pl-2 hover:bg-hover">
      <span className={`mt-5 size-1 shrink-0 rounded-full ${n.read ? "" : "bg-[#3ea6ff]"}`} />
      {n.type in CHANNEL_NEWS ? (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-chip">
          <PlayMark className="h-5" />
        </span>
      ) : (
        <Avatar src={n.actor?.avatar ?? null} name={n.actor?.name ?? "?"} size={48} />
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-3 text-sm leading-5">{message(n)}</p>
        <p className="mt-1 text-xs leading-[18px] text-muted">{formatAgo(n.createdAt, now)}</p>
      </div>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="h-12 w-[86px] shrink-0 rounded-lg object-cover" />
      )}
      <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          aria-label="Action menu"
          onClick={() => setMenu(!menu)}
          className={`flex size-10 items-center justify-center rounded-full hover:bg-chip-hover ${menu ? "" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"}`}
        >
          <Icon name="more" />
        </button>
        {menu && (
          <MenuPanel className="top-10 right-0 w-max">
            <MenuItem
              icon={<Icon name="close" />}
              onClick={() => {
                close();
                onHide();
              }}
            >
              Hide this notification
            </MenuItem>
          </MenuPanel>
        )}
      </div>
    </div>
  );
}

export default function Notifications({ initial }: { initial: number }) {
  const router = useRouter();
  const [count, setCount] = useState(initial);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: NotificationItem[]; now: number } | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  useTitleCount(count);

  useEffect(() => {
    const timer = setInterval(() => {
      fetch("/api/notifications?count=1")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setCount(d.unseen))
        .catch(() => {});
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  const toggle = async () => {
    if (open) return close();
    setOpen(true);
    const res = await fetch("/api/notifications");
    if (!res.ok) return;
    const d = (await res.json()) as { items: NotificationItem[] };
    setData({ items: d.items, now: Date.now() });
    setCount(0);
    markAllSeen();
  };

  return (
    <div ref={ref} className="relative">
      <button aria-label="Notifications" onClick={toggle} className={`relative flex size-10 items-center justify-center rounded-full hover:bg-hover active:bg-press ${open ? "bg-press" : ""}`}>
        <Icon name="bell" />
        {count > 0 && (
          <span className="absolute top-0.5 right-0 min-w-4 rounded-full bg-badge px-1 text-center text-[11px] leading-4 font-medium text-white">{count > 9 ? "9+" : count}</span>
        )}
      </button>
      {open && (
        <MenuPanel className="top-11 right-0 max-h-[calc(100vh-88px)] w-[480px] max-w-[calc(100vw-24px)] py-0">
          <div className="sticky top-0 z-10 flex h-12 items-center justify-between border-b border-divider bg-menu pr-2 pl-4">
            <span className="text-base">Notifications</span>
            <Link href="/account_notifications" aria-label="Settings" onClick={close} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="settings" />
            </Link>
          </div>
          {!data ? (
            <div className="flex h-40 items-center justify-center">
              <svg viewBox="0 0 32 32" className="size-8 animate-spin text-muted [animation-duration:1.2s]" aria-label="Loading">
                <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="60 100" />
              </svg>
            </div>
          ) : data.items.length ? (
            <div className="py-2">
              {data.items.map((n) => (
                <Row
                  key={n.id}
                  n={n}
                  now={data.now}
                  onOpen={() => {
                    close();
                    markRead(n.id);
                    if (n.video) openedFrom(FROM_SUBSCRIPTIONS.includes(n.type) ? "notification" : "inbox", n.video.id);
                    if (n.inviteId) router.push(`/channel_invite/${n.inviteId}`);
                    else if (n.type === "family_invite" || n.type === "family_joined") router.push("/myaccount/family");
                    else if (n.type in CHANNEL_NEWS) router.push(CHANNEL_NEWS[n.type].href);
                    else if (n.type in NEWS && n.video) router.push(newsLink(n.type, n.video.id));
                    else if (n.post) router.push(`/post/${n.post.id}${n.comment ? `?lc=${n.comment.id}` : ""}`);
                    else if (n.course) router.push(`/playlist?list=${n.course.id}${n.comment ? `&lc=${n.comment.id}` : ""}`);
                    else if (n.video) router.push(n.video.isShort && !n.comment ? `/shorts/${n.video.id}` : `/watch?v=${n.video.id}${n.comment ? `&lc=${n.comment.id}` : ""}`);
                  }}
                  onHide={() => {
                    hideNotification(n.id);
                    setData({ ...data, items: data.items.filter((x) => x.id !== n.id) });
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center px-10 py-16 text-center">
              <Icon name="bell" size={100} className="text-muted" />
              <p className="mt-4 text-base font-medium">Your notifications live here</p>
              <p className="mt-2 text-sm text-muted">Subscribe to your favorite channels to receive notifications about their latest videos.</p>
            </div>
          )}
        </MenuPanel>
      )}
    </div>
  );
}
