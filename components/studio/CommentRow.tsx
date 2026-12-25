"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { moderate, replyToComment } from "@/lib/actions/moderation";
import { useCan } from "./Access";

export type StudioComment = {
  id: string;
  text: string;
  ago: string;
  author: { name: string; handle: string; avatar: string | null };
  hearted: boolean;
  held: boolean;
  isReply: boolean;
  video: { id: string; title: string; thumbnail: string };
};

export default function CommentRow({ c, own }: { c: StudioComment; own: boolean }) {
  const canEdit = useCan("edit");
  const [hearted, setHearted] = useState(c.hearted);
  const [gone, setGone] = useState<string | null>(null);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");

  if (gone) return <div className="border-b border-studio-border px-6 py-5 text-[13px] text-muted">{gone}</div>;

  const act = async (action: "approve" | "remove" | "delete") => {
    await moderate(c.id, action);
    setGone(action === "approve" ? "Comment approved and published" : "Comment removed");
  };

  return (
    <div className="flex gap-4 border-b border-studio-border px-6 py-4">
      <Link href={`/@${c.author.handle}`}>
        <Avatar src={c.author.avatar} name={c.author.name} size={40} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-xs">
          <span className="font-medium">@{c.author.handle}</span> <span className="text-muted">• {c.ago}</span>
          {c.isReply && <span className="ml-2 text-muted">Reply</span>}
        </p>
        <p className="mt-1 text-[13px] whitespace-pre-wrap">{c.text}</p>
        {canEdit && (
          <div className="mt-1 -ml-2 flex items-center gap-1">
            {c.held ? (
              <>
                <button onClick={() => act("approve")} className="flex h-8 items-center gap-1 rounded-full px-2 text-xs font-medium hover:bg-hover">
                  <Icon name="check" size={18} />
                  Approve
                </button>
                <button onClick={() => act("remove")} className="flex h-8 items-center gap-1 rounded-full px-2 text-xs font-medium hover:bg-hover">
                  <Icon name="trash" size={18} />
                  Remove
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setReplying(!replying)} className="h-8 rounded-full px-3 text-xs font-medium hover:bg-hover">
                  Reply
                </button>
                {!own && (
                  <button
                    aria-label={hearted ? "Remove heart" : "Heart"}
                    title={hearted ? "Remove heart" : "Heart"}
                    onClick={async () => {
                      setHearted(!hearted);
                      await moderate(c.id, hearted ? "unheart" : "heart");
                    }}
                    className={`flex size-8 items-center justify-center rounded-full text-lg hover:bg-hover ${hearted ? "text-[#ff0033]" : "text-muted"}`}
                  >
                    {hearted ? "♥" : "♡"}
                  </button>
                )}
                <button aria-label="Remove" title="Remove" onClick={() => act("remove")} className="flex size-8 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="trash" size={18} className="text-muted" />
                </button>
              </>
            )}
          </div>
        )}
        {replying && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!text.trim()) return;
              const ok = await replyToComment(c.id, text);
              if (!ok) return toast("Couldn't post your reply");
              toast("Reply posted");
              setText("");
              setReplying(false);
            }}
            className="mt-2 flex items-center gap-2"
          >
            <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a reply..." className="flex-1 border-b border-studio-border bg-transparent py-1 text-[13px] outline-none focus:border-text" />
            <button type="button" onClick={() => setReplying(false)} className="h-8 rounded-full px-3 text-xs font-medium hover:bg-hover">
              Cancel
            </button>
            <button disabled={!text.trim()} className="h-8 rounded-full bg-blue px-3 text-xs font-medium text-white disabled:bg-chip disabled:text-muted">
              Reply
            </button>
          </form>
        )}
      </div>
      <Link href={`/watch?v=${c.video.id}&lc=${c.id}`} className="flex w-[260px] shrink-0 gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.video.thumbnail} alt="" className="h-[50px] w-[88px] shrink-0 rounded object-cover" />
        <span className="line-clamp-2 text-xs">{c.video.title}</span>
      </Link>
    </div>
  );
}
