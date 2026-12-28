"use client";

import { useState } from "react";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { type CommentAction, moderate, moreComments, setAuthors } from "@/lib/actions/moderation";
import type { CommentFilters } from "@/lib/commentFilters";
import type { StudioComment } from "@/lib/studioComments";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import CommentRow, { type Me } from "./CommentRow";
import Inbox, { BulkButton, usePaged } from "./Inbox";

export function Ask({ title, action, onClose, onConfirm, children }: { title: string; action: string; onClose: () => void; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <StudioDialog
      title={title}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className={primary}
          >
            {action}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">{children}</p>
    </StudioDialog>
  );
}

export const people = (handles: string[]) => (handles.length === 1 ? `@${handles[0]}` : `${handles.length} users`);

const EMPTY = { published: "No comments here yet", held: "No comments are being held for review" };

export default function CommentsInbox({ filters, first, now, me }: { filters: CommentFilters; first: { items: StudioComment[]; next: string | null }; now: number; me: Me }) {
  const { items, cursor, load, hide, undo } = usePaged(first, (at) => moreComments(filters, at));
  const [ask, setAsk] = useState<{ kind: "heart" | "hide"; comments: StudioComment[] } | null>(null);
  const [hearted, setHearted] = useState<string[]>([]);

  const act = async (ids: string[], action: CommentAction, from: "published" | "held") => {
    hide(ids);
    await moderate(ids, action);
    const what = ids.length === 1 ? "Comment" : `${ids.length} comments`;
    if (action === "delete") return toast(`${what} deleted`);
    toast(`${what} ${action === "approve" ? "approved" : "removed"}`, {
      action: {
        label: "Undo",
        onClick: async () => {
          await moderate(ids, from === "held" ? "hold" : "approve");
          undo(ids);
        },
      },
    });
  };

  const authors = [...new Set(ask?.comments.map((c) => c.author.handle))];

  return (
    <>
      <Inbox
        items={items}
        heading="Comment"
        cursor={cursor}
        load={load}
        empty={filters.search || filters.similar ? "No comments match your search" : EMPTY[filters.status]}
        bulk={(chosen) => {
          const ids = chosen.map((c) => c.id);
          return (
            <>
              {filters.status === "held" ? (
                <BulkButton icon="check" onClick={() => act(ids, "approve", "held")}>
                  Approve
                </BulkButton>
              ) : (
                <BulkButton icon="heart" onClick={() => setAsk({ kind: "heart", comments: chosen })}>
                  Heart
                </BulkButton>
              )}
              <BulkButton icon="trash" onClick={() => act(ids, "remove", filters.status)}>
                Remove
              </BulkButton>
              <BulkButton icon="flag" onClick={() => openReport(...ids.map((commentId) => ({ commentId })))}>
                Report
              </BulkButton>
              <BulkButton icon="block" onClick={() => setAsk({ kind: "hide", comments: chosen })}>
                Hide user from channel
              </BulkButton>
            </>
          );
        }}
      >
        {(c) => (
          <CommentRow key={hearted.includes(c.id) ? `${c.id} hearted` : c.id} c={hearted.includes(c.id) ? { ...c, hearted: true } : c} now={now} me={me} single={Boolean(filters.video)} onAct={act} onHide={(comment) => setAsk({ kind: "hide", comments: [comment] })} />
        )}
      </Inbox>
      {ask?.kind === "heart" && (
        <Ask
          title={`Heart ${ask.comments.length === 1 ? "this comment" : `${ask.comments.length} comments`}?`}
          action="Heart"
          onClose={() => setAsk(null)}
          onConfirm={async () => {
            const ids = ask.comments.filter((c) => !c.own).map((c) => c.id);
            setHearted([...hearted, ...ids]);
            await moderate(ids, "heart");
            toast(ids.length === 1 ? "Comment hearted" : `${ids.length} comments hearted`);
          }}
        >
          Viewers get a notification when you heart their comment.
        </Ask>
      )}
      {ask?.kind === "hide" && (
        <Ask
          title={`Hide ${people(authors)} from your channel?`}
          action="Hide"
          onClose={() => setAsk(null)}
          onConfirm={async () => {
            hide(items.filter((c) => authors.includes(c.author.handle)).map((c) => c.id));
            await setAuthors(ask.comments.map((c) => c.id), "hidden");
            toast(`${people(authors)} hidden from your channel`);
          }}
        >
          Their comments, posts and live chat messages won&apos;t be shown to anyone but them. You can undo this in Settings, under Community moderation.
        </Ask>
      )}
    </>
  );
}
