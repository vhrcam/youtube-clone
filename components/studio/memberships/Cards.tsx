"use client";

import Link from "next/link";
import Avatar from "@/components/Avatar";
import { toast } from "@/components/Toast";
import { formatAgo } from "@/lib/format";
import { LearnMore } from "../Hint";
import { card, secondary } from "../styles";

export type JoinedVideo = { id: string; title: string; thumbnail: string; joins: number };
export type MemberComment = { id: string; text: string; name: string; avatar: string | null; badge: { url: string; label: string } | null; createdAt: number; title: string };

export function JoinedOn({ videos }: { videos: JoinedVideo[] }) {
  return (
    <section className={`${card} min-w-0 px-6 py-5`}>
      <h2 className="text-lg font-bold">Recent videos that members joined on</h2>
      <p className="mt-1 text-sm text-muted">{videos.length ? "Last 90 days" : "When viewers join while watching one of your videos, it shows up here."}</p>
      <ul className="mt-3 space-y-3">
        {videos.map((v) => (
          <li key={v.id}>
            <Link href={`/studio/video/${v.id}/analytics`} className="group flex items-center gap-4 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumbnail} alt="" className="aspect-video w-24 shrink-0 rounded-md object-cover" />
              <span className="min-w-0 flex-1">
                <span translate="no" className="line-clamp-2 group-hover:underline">
                  {v.title}
                </span>
                <span className="mt-0.5 block text-xs text-muted">{`${v.joins} ${v.joins === 1 ? "member" : "members"} joined`}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MemberComments({ comments, now }: { comments: MemberComment[]; now: number }) {
  return (
    <section className={`${card} flex min-w-0 flex-col items-start px-6 py-5`}>
      <h2 className="text-lg font-bold">Recent comments by members</h2>
      {!comments.length && <p className="mt-1 text-sm text-muted">Comments from your members show up here.</p>}
      <ul className="mt-3 mb-4 w-full space-y-4">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3 text-sm">
            <Avatar src={c.avatar} name={c.name} size={32} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <span translate="no" className="truncate">
                  {c.name}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.badge && <img src={c.badge.url} alt={c.badge.label} title={c.badge.label} className="size-4 shrink-0" />}
                <span className="shrink-0">{`• ${formatAgo(c.createdAt, now)}`}</span>
              </p>
              <p translate="no" className="mt-0.5 line-clamp-2">
                {c.text}
              </p>
              <p translate="no" className="mt-0.5 truncate text-xs text-muted">
                {c.title}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {comments.length > 0 && (
        <Link href="/studio/comments?sort=newest&members=1" className={`${secondary} mt-auto`}>
          See more
        </Link>
      )}
    </section>
  );
}

export function Resources({ handle }: { handle: string }) {
  const links = [
    ["join", "Share your memberships window", "Add this link to your descriptions, posts, cards and end screens."],
    ["allow_gifts", "Invite viewers to accept gifts", "Viewers who open this link can opt in to gift memberships on your channel."],
  ];
  return (
    <section className={`${card} px-6 py-5`}>
      <h2 className="text-lg font-bold">Resources</h2>
      <ul className="mt-2 divide-y divide-studio-border text-sm">
        {links.map(([path, title, text]) => (
          <li key={path} className="flex items-center gap-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{title}</p>
              <p className="text-muted">{text}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(`${location.origin}/@${handle}/${path}`);
                toast("Link copied to clipboard");
              }}
              className={secondary}
            >
              Copy link
            </button>
          </li>
        ))}
        <li className="py-3">
          <p className="font-medium">Get more from your memberships</p>
          <p className="text-muted">
            Tips for levels, perks, trials and members-first videos. <LearnMore article="memberships-studio" />
          </p>
        </li>
      </ul>
    </section>
  );
}
