"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { morePosts } from "@/lib/actions/moderation";
import { moderatePosts } from "@/lib/actions/posts";
import { formatAgo } from "@/lib/format";
import type { Post } from "@/lib/posts";
import { useCan } from "../Access";
import { Dropdown } from "../insights/Pickers";
import { secondary } from "../styles";
import { StatusChip } from "./CommentFilterBar";
import { Ask, people } from "./CommentsInbox";
import Inbox, { BulkButton, usePaged } from "./Inbox";

type Status = "published" | "held";

function Preview({ post }: { post: Post }) {
  return (
    <>
      <p className="mt-1 line-clamp-6 text-sm leading-5 break-words whitespace-pre-wrap">{post.text}</p>
      {post.images.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {post.images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" className="size-[120px] rounded-lg object-cover" />
          ))}
        </div>
      )}
      {post.poll && (
        <ul className="mt-2 max-w-[420px] space-y-2">
          {post.poll.options.map((o, i) => (
            <li key={i} className="flex min-h-9 items-center gap-3 rounded-lg border border-studio-border px-3 py-1.5 text-sm">
              {o.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={o.image} alt="" className="size-10 rounded object-cover" />
              )}
              {o.text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ViewerPosts({ status, first, now }: { status: Status; first: { items: Post[]; next: string | null }; now: number }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const { items, cursor, load, hide, undo } = usePaged(first, (at) => morePosts(status, at));
  const [hiding, setHiding] = useState<Post[] | null>(null);

  const act = async (ids: string[], action: "approve" | "remove") => {
    hide(ids);
    await moderatePosts(ids, action);
    toast(`${ids.length === 1 ? "Post" : `${ids.length} posts`} ${action === "approve" ? "approved" : "removed"}`, {
      action: {
        label: "Undo",
        onClick: async () => {
          await moderatePosts(ids, status === "held" ? "hold" : "approve");
          undo(ids);
        },
      },
    });
  };
  const authors = [...new Set(hiding?.map((p) => p.channel.handle))];

  return (
    <>
      <div className="flex min-h-12 items-center gap-2 py-2">
        <Icon name="filterList" className="mr-2 -ml-2" />
        <StatusChip kind="posts" value={status} onChange={(next) => router.push(`/studio/comments?tab=posts${next === "held" ? "&status=held" : ""}`)} />
      </div>
      <Inbox
        items={items}
        heading="Post"
        cursor={cursor}
        load={load}
        empty={status === "held" ? "No posts are being held for review" : "Posts from your viewers show up here"}
        bulk={(chosen) => {
          const ids = chosen.map((p) => p.id);
          return (
            <>
              {status === "held" && (
                <BulkButton icon="check" onClick={() => act(ids, "approve")}>
                  Approve
                </BulkButton>
              )}
              <BulkButton icon="trash" onClick={() => act(ids, "remove")}>
                Remove
              </BulkButton>
              <BulkButton icon="flag" onClick={() => openReport(...ids.map((postId) => ({ postId })))}>
                Report
              </BulkButton>
            </>
          );
        }}
      >
        {(p) => (
          <>
            <Link href={`/@${p.channel.handle}`} className="self-start">
              <Avatar src={p.channel.avatar} name={p.channel.name} size={40} />
            </Link>
            <div className="min-w-0 lg:col-span-2">
              <p className="flex gap-x-2 text-sm leading-5 text-muted">
                <Link href={`/@${p.channel.handle}`} className="hover:text-text">
                  @{p.channel.handle}
                </Link>
                <span>•</span>
                <Link href={`/post/${p.id}`} suppressHydrationWarning className="hover:text-text">
                  {formatAgo(p.createdAt, now)}
                </Link>
              </p>
              <Preview post={p} />
              {canEdit && (
                <div className="mt-2 flex items-center gap-2">
                  {status === "held" && (
                    <button type="button" onClick={() => act([p.id], "approve")} className={secondary}>
                      Approve
                    </button>
                  )}
                  <button type="button" onClick={() => act([p.id], "remove")} className={secondary}>
                    Remove
                  </button>
                  <Dropdown name="More options" className="flex size-10 items-center justify-center rounded-full hover:bg-hover" panel="left-0 w-max" label={<Icon name="more" />}>
                    {(close) => (
                      <>
                        <MenuItem
                          onClick={() => {
                            close();
                            openReport({ postId: p.id });
                          }}
                        >
                          Report
                        </MenuItem>
                        <MenuItem
                          onClick={() => {
                            close();
                            setHiding([p]);
                          }}
                        >
                          Hide user from channel
                        </MenuItem>
                      </>
                    )}
                  </Dropdown>
                </div>
              )}
            </div>
          </>
        )}
      </Inbox>
      {hiding && (
        <Ask
          title={`Hide ${people(authors)} from your channel?`}
          action="Hide"
          onClose={() => setHiding(null)}
          onConfirm={async () => {
            hide(items.filter((p) => authors.includes(p.channel.handle)).map((p) => p.id));
            await moderatePosts(hiding.map((p) => p.id), "hide");
            toast(`${people(authors)} hidden from your channel`);
          }}
        >
          Their comments, posts and live chat messages won&apos;t be shown to anyone but them. You can undo this in Settings, under Community moderation.
        </Ask>
      )}
    </>
  );
}
