"use client";

import Link from "next/link";
import Avatar from "@/components/Avatar";
import { moreMentions } from "@/lib/actions/moderation";
import { formatAgo } from "@/lib/format";
import type { Mention } from "@/lib/studioComments";
import { secondary } from "../styles";
import Inbox, { usePaged } from "./Inbox";
import PlaceLink from "./PlaceLink";

const KINDS = { comment: ["Mentioned you in a comment", "Reply"], post: ["Mentioned you in a post", "View post"], video: ["Mentioned you in a video", "View video"] };

export default function Mentions({ first, now }: { first: { items: Mention[]; next: string | null }; now: number }) {
  const { items, cursor, load } = usePaged(first, moreMentions);
  return (
    <div className="-mt-px">
      <Inbox items={items} heading="Mention" cursor={cursor} load={load} empty="When other channels mention you, you'll see it here">
        {(m) => (
          <>
            <Link href={`/@${m.author.handle}`} className="self-start">
              <Avatar src={m.author.avatar} name={m.author.name} size={40} />
            </Link>
            <div className="min-w-0">
              <p className="flex flex-wrap gap-x-2 text-sm leading-5 text-muted">
                <Link href={`/@${m.author.handle}`} className="hover:text-text">
                  @{m.author.handle}
                </Link>
                <span>•</span>
                <span suppressHydrationWarning>{formatAgo(m.createdAt, now)}</span>
                <span>•</span>
                {KINDS[m.kind][0]}
              </p>
              <p className="mt-1 line-clamp-4 text-sm leading-5 break-words whitespace-pre-wrap">{m.text}</p>
              <Link href={m.place.href} className={`${secondary} mt-2`}>
                {KINDS[m.kind][1]}
              </Link>
            </div>
            <PlaceLink place={m.place} />
          </>
        )}
      </Inbox>
    </div>
  );
}
