"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { HeartFilledIcon, PinIcon } from "@/components/watch/icons";
import { type CommentAction, commentThread, moderate, reactAsCreator, replyToComment, setAuthors } from "@/lib/actions/moderation";
import { commentsPath } from "@/lib/commentFilters";
import { formatAgo, formatCount } from "@/lib/format";
import type { StudioComment } from "@/lib/studioComments";
import { useCan } from "../Access";
import { Radio } from "../DetailsForm";
import { Dropdown } from "../insights/Pickers";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";
import { useGate } from "../useGate";
import PlaceLink from "./PlaceLink";
import { suggestionsFor } from "./suggestions";

export type Me = { name: string; avatar: string | null };
export type RowProps = { now: number; me: Me; single: boolean; onAct: (ids: string[], action: CommentAction, from: "published" | "held") => void; onHide: (c: StudioComment) => void };

const round = "flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover";

function ModeratorDialog({ c, onClose }: { c: StudioComment; onClose: () => void }) {
  const [role, setRole] = useState<"manager" | "moderator">("moderator");
  return (
    <StudioDialog
      title="Add as moderator"
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              await setAuthors([c.id], role);
              toast(`@${c.author.handle} is now a ${role === "manager" ? "managing" : "standard"} moderator`);
              onClose();
            }}
            className={primary}
          >
            Add
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Radio checked={role === "manager"} onChange={() => setRole("manager")} label="Managing moderator" help="Can add and remove standard moderators, manage blocked words, hide users, and hold or remove comments and posts" />
        <Radio checked={role === "moderator"} onChange={() => setRole("moderator")} label="Standard moderator" help="Can hide users and hold or remove comments and posts" />
      </div>
    </StudioDialog>
  );
}

function ReplyBox({ me, text, onChange, busy, onCancel, onSend }: { me: Me; text: string; onChange: (text: string) => void; busy: boolean; onCancel: () => void; onSend: () => void }) {
  return (
    <div className="mt-3 flex gap-4">
      <Avatar src={me.avatar} name={me.name} size={24} className="mt-2.5" />
      <div className="min-w-0 flex-1">
        <div className={`${input} flex px-3 py-2.5`}>
          <textarea
            autoFocus
            rows={1}
            value={text}
            maxLength={10000}
            onFocus={(e) => e.target.setSelectionRange(text.length, text.length)}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Add a reply..."
            aria-label="Reply"
            className="field-sizing-content w-full resize-none bg-transparent text-sm outline-none"
          />
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={busy || !text.trim()} onClick={onSend} className={primary}>
            Reply
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CommentRow({ c: initial, now, me, single, onAct, onHide, nested = false }: RowProps & { c: StudioComment; nested?: boolean }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const canPin = useGate("pins");
  const [c, setC] = useState(initial);
  const [replies, setReplies] = useState<StudioComment[] | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [suggesting, setSuggesting] = useState(true);
  const [promoting, setPromoting] = useState(false);
  const status = c.held ? "held" : "published";

  const toggle = async () => {
    setOpen(!open);
    if (!open && !replies) setReplies(await commentThread(c.id));
  };

  const react = (value: 1 | -1) => {
    const next = c.reaction === value ? 0 : value;
    setC({ ...c, reaction: next, likes: c.likes + (next === 1 ? 1 : 0) - (c.reaction === 1 ? 1 : 0) });
    reactAsCreator(c.id, next);
  };

  const mark = (action: "heart" | "unheart" | "pin" | "unpin") => {
    setC(action === "pin" || action === "unpin" ? { ...c, pinned: action === "pin" } : { ...c, hearted: action === "heart" });
    moderate([c.id], action);
  };

  const send = async () => {
    setBusy(true);
    const [sent, before] = await Promise.all([replyToComment(c.id, draft!), replies ?? commentThread(c.id)]);
    setBusy(false);
    if (!sent) return toast("Couldn't post your reply");
    setReplies([...before.filter((r) => r.id !== sent.id), sent]);
    setC({ ...c, replies: c.replies + 1 });
    setOpen(true);
    setDraft(null);
  };

  const act = (action: "approve" | "remove" | "delete") => onAct([c.id], action, status);
  const menu = (close: () => void) => {
    const item = (text: string, onClick: () => void) => (
      <MenuItem
        onClick={() => {
          close();
          onClick();
        }}
      >
        {text}
      </MenuItem>
    );
    return (
      <>
        {single && !c.held && !c.parent && item(c.pinned ? "Unpin" : "Pin", () => (c.pinned ? mark("unpin") : canPin() && mark("pin")))}
        {c.own ? (
          item("Delete", () => act("delete"))
        ) : (
          <>
            {!c.held && item("Remove", () => act("remove"))}
            {item("Report", () => openReport({ commentId: c.id }))}
            {item("Hide user from channel", () => onHide(c))}
            {!c.held && (
              <>
                {item("Always approve comments from this user", async () => {
                  await setAuthors([c.id], "approved");
                  toast(`Comments from @${c.author.handle} will always be approved`);
                })}
                {item("Add as moderator", () => setPromoting(true))}
                {item("Find similar comments", () => router.push(commentsPath({ similar: c.id })))}
              </>
            )}
          </>
        )}
      </>
    );
  };

  return (
    <div className={nested ? "grid grid-cols-[40px_minmax(0,1fr)]" : "contents"}>
      <Link href={`/@${c.author.handle}`} className="self-start">
        <Avatar src={c.author.avatar} name={c.author.name} size={nested ? 24 : 40} />
      </Link>
      <div className="min-w-0">
        {c.pinned && (
          <p className="flex items-center gap-1 text-xs leading-[18px] text-muted">
            <PinIcon className="size-4" />
            Pinned
          </p>
        )}
        <p className="flex flex-wrap items-center gap-x-2 text-sm leading-5 text-muted">
          <Link href={`/@${c.author.handle}`} className="hover:text-text">
            @{c.author.handle}
          </Link>
          {c.badge && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.badge.url} alt={c.badge.label} title={c.badge.label} className="size-4" />
          )}
          {c.subscriber && (
            <span title="Public subscriber">
              <Icon name="subscriptions" size={16} />
            </span>
          )}
          <span>•</span>
          <Link href={c.place.href} suppressHydrationWarning className="hover:text-text">
            {`${formatAgo(c.createdAt, now)}${c.edited ? " (edited)" : ""}`}
          </Link>
          {c.held && c.spam && <span className="rounded bg-chip px-1.5 text-xs leading-[18px] font-medium text-text">Likely spam</span>}
        </p>
        {c.parent && !nested && <p className="mt-0.5 truncate text-xs leading-[18px] text-muted">{`Replied to @${c.parent.handle}: ${c.parent.text}`}</p>}
        <p className="mt-1 text-sm leading-5 break-words whitespace-pre-wrap">{c.text}</p>
        {canEdit && c.held && (
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={() => act("approve")} className={secondary}>
              Approve
            </button>
            <button type="button" onClick={() => act("remove")} className={secondary}>
              Remove
            </button>
            <Dropdown className={round} name="More options" panel="w-max" label={<Icon name="more" />}>
              {menu}
            </Dropdown>
          </div>
        )}
        {canEdit && !c.held && (
          <div className="mt-2 flex min-h-9 flex-wrap items-center gap-x-4 [&_button.size-10]:-my-0.5">
            <span className="flex gap-2">
              <button type="button" onClick={() => setDraft(draft === null ? "" : null)} className={secondary}>
                Reply
              </button>
              {!nested && (
                <button type="button" aria-expanded={open} onClick={toggle} className="flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium text-muted hover:bg-hover">
                  {`${formatCount(c.replies)} ${c.replies === 1 ? "reply" : "replies"}`}
                  <Icon name={open ? "chevronUp" : "chevronDown"} />
                </button>
              )}
            </span>
            <span className="flex items-center">
              <button type="button" aria-label="Like" title="Like" aria-pressed={c.reaction === 1} onClick={() => react(1)} className={round}>
                <Icon name={c.reaction === 1 ? "likedFilled" : "liked"} />
              </button>
              {c.likes > 0 && <span className="text-sm text-muted">{formatCount(c.likes)}</span>}
            </span>
            <button type="button" aria-label="Dislike" title="Dislike" aria-pressed={c.reaction === -1} onClick={() => react(-1)} className={round}>
              <Icon name={c.reaction === -1 ? "thumbDownFilled" : "thumbDown"} />
            </button>
            {!c.own && (
              <button type="button" aria-label={c.hearted ? "Remove heart" : "Heart"} title={c.hearted ? "Remove heart" : "Heart"} aria-pressed={c.hearted} onClick={() => mark(c.hearted ? "unheart" : "heart")} className={`${round} relative`}>
                {c.hearted ? (
                  <>
                    <Avatar src={me.avatar} name={me.name} size={24} />
                    <HeartFilledIcon className="absolute right-0.5 bottom-0.5 size-4 fill-[#ff0033]" />
                  </>
                ) : (
                  <Icon name="heart" />
                )}
              </button>
            )}
            <Dropdown className={round} name="More options" panel="w-max" label={<Icon name="more" />}>
              {menu}
            </Dropdown>
          </div>
        )}
        {canEdit && draft !== null ? (
          <ReplyBox me={me} text={draft} onChange={setDraft} busy={busy} onCancel={() => setDraft(null)} onSend={send} />
        ) : (
          canEdit &&
          suggesting &&
          !nested &&
          !c.held &&
          !c.own &&
          c.replies === 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 [&_button.size-10]:-my-1">
              {suggestionsFor(c.text).map((text) => (
                <button key={text} type="button" onClick={() => setDraft(text)} className="h-8 rounded-lg border border-studio-border px-3 text-sm font-medium text-muted hover:bg-hover">
                  {text}
                </button>
              ))}
              <Dropdown className={round} name="Suggestion options" panel="w-max" label={<Icon name="more" />}>
                {(close) => (
                  <MenuItem
                    icon={<Icon name="feedback" />}
                    onClick={() => {
                      close();
                      setSuggesting(false);
                      toast("Thanks for the feedback");
                    }}
                  >
                    Something wrong?
                  </MenuItem>
                )}
              </Dropdown>
            </div>
          )
        )}
        {open && replies && replies.length > 0 && (
          <div className="mt-4 space-y-5">
            {replies.map((r) => (
              <CommentRow
                key={r.id}
                c={r}
                nested
                now={now}
                me={me}
                single={false}
                onHide={onHide}
                onAct={(ids, action, from) => {
                  setReplies(replies.filter((x) => x.id !== r.id));
                  setC({ ...c, replies: Math.max(0, c.replies - 1) });
                  onAct(ids, action, from);
                }}
              />
            ))}
          </div>
        )}
        {promoting && <ModeratorDialog c={c} onClose={() => setPromoting(false)} />}
      </div>
      {!nested && <PlaceLink place={c.place} />}
    </div>
  );
}
