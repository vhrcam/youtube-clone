import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import CommentRow from "@/components/studio/CommentRow";
import NoChannel from "@/components/studio/NoChannel";
import { channelComments } from "@/lib/comments";
import { formatAgo } from "@/lib/format";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel community" };

async function Comments({ searchParams }: { searchParams: PageProps<"/studio/comments">["searchParams"] }) {
  const [me, params, now] = await Promise.all([viewer(), searchParams, requestTime()]);
  if (!me?.channel) return <NoChannel />;
  const status = params.status === "held" ? "held" : "published";
  const videoId = typeof params.video === "string" ? params.video : null;
  const cursor = typeof params.cursor === "string" ? params.cursor : null;
  const { items, next } = await channelComments(me.channel.id, { status, videoId, cursor });
  const base = `/studio/comments?${videoId ? `video=${videoId}&` : ""}`;
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Channel community</h1>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        <span className="flex h-12 items-center border-b-[3px] border-[#cc0000] px-6 text-[15px] font-medium">Comments</span>
        <span className="flex h-12 shrink-0 items-center px-6 text-[15px] text-muted/60">Mentions</span>
        <span className="flex h-12 shrink-0 items-center px-6 text-[15px] text-muted/60">Posts</span>
      </div>
      <div className="flex items-center gap-2 border-b border-studio-border py-3">
        {(
          [
            ["published", "Published"],
            ["held", "Held for review"],
          ] as const
        ).map(([key, label]) => (
          <Link key={key} href={`${base}status=${key}`} className={`flex h-8 items-center rounded-full px-3 text-[13px] ${status === key ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`}>
            {label}
          </Link>
        ))}
        {videoId && (
          <Link href={`/studio/comments?status=${status}`} className="ml-2 flex h-8 items-center gap-1 rounded-full border border-studio-border px-3 text-[13px] hover:bg-hover">
            One video
            <Icon name="close" size={16} />
          </Link>
        )}
      </div>
      <div className="rounded-b bg-studio-card">
        {items.length ? (
          items.map((c) => (
            <CommentRow
              key={c.id}
              own={c.author.id === me.channel?.id}
              c={{
                id: c.id,
                text: c.text,
                ago: formatAgo(c.createdAt, now),
                author: { name: c.author.name, handle: c.author.handle, avatar: c.author.avatar },
                hearted: c.hearted,
                held: c.held,
                isReply: Boolean(c.parentId),
                video: c.video,
              }}
            />
          ))
        ) : (
          <div className="flex flex-col items-center py-20 text-center text-[13px] text-muted">
            <Icon name="comment" size={64} />
            <p className="mt-3">{status === "held" ? "No comments are being held for review" : "No comments here yet"}</p>
          </div>
        )}
      </div>
      {next && (
        <Link href={`${base}status=${status}&cursor=${next}`} className="mt-4 inline-flex h-9 items-center rounded-sm px-4 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
          Load more
        </Link>
      )}
    </div>
  );
}

export default function StudioComments({ searchParams }: PageProps<"/studio/comments">) {
  return (
    <Suspense>
      <Comments searchParams={searchParams} />
    </Suspense>
  );
}
