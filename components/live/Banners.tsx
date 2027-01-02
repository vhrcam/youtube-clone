"use client";

import { type ReactNode, useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { EmojiText } from "@/components/watch/emoji";
import { DeleteIcon, MoreVertIcon, PinIcon, SuperChatIcon } from "@/components/watch/icons";
import type { LiveGoal } from "@/lib/goals";
import type { LiveQuestion } from "@/lib/qna";
import { formatMoney } from "@/lib/supers";
import { chatText } from "./Mentions";
import type { LiveChatMessage, LivePoll } from "./useLiveViewer";

export async function liveAction(videoId: string, action: "poll" | "qna" | "goal" | "moderate" | "settings", body: unknown) {
  const res = await fetch(`/api/live/${videoId}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const { error } = (await res?.json().catch(() => ({}))) ?? { error: "Something went wrong. Try again later." };
  if (error) toast(error as string);
  return !error;
}

const link = "h-8 shrink-0 rounded-full px-3 text-xs font-medium text-blue hover:bg-blue-hover";

function Banner({ icon, label, end, open, onToggle, children }: { icon: ReactNode; label: ReactNode; end?: ReactNode; open: boolean; onToggle?: () => void; children: ReactNode }) {
  return (
    <div className="shrink-0 border-b border-divider pt-2 pr-1 pb-3 pl-4">
      <div className="flex h-8 items-center gap-2 text-[13px] leading-4 text-muted">
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {end}
        {onToggle && (
          <button aria-label={open ? "Collapse" : "Expand"} className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-chip-hover" onClick={onToggle}>
            <Icon name={open ? "chevronUp" : "chevronDown"} />
          </button>
        )}
      </div>
      <div className="pr-3">{children}</div>
    </div>
  );
}

function Options({ label, icon, onPick }: { label: string; icon: ReactNode; onPick: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative shrink-0">
      <button aria-label="More options" className="grid size-8 place-items-center rounded-full text-text hover:bg-chip-hover" onClick={() => setOpen(!open)}>
        <MoreVertIcon className="size-5" />
      </button>
      {open && (
        <MenuPanel className="top-8 right-0 w-max min-w-[160px] text-text">
          <MenuItem
            icon={icon}
            onClick={() => {
              close();
              onPick();
            }}
          >
            {label}
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

function Said({ author, text, open }: { author: LiveChatMessage["author"]; text: ReactNode; open: boolean }) {
  return (
    <div className="mt-1 flex items-start text-[13px] leading-4">
      <Avatar src={author.avatar} name={author.name} size={24} className="shrink-0" />
      <p className={`ml-3 min-w-0 py-1 break-words ${open ? "" : "truncate"}`}>
        <span translate="no" className="mr-2 font-medium text-muted">@{author.handle}</span>
        {text}
      </p>
    </div>
  );
}

export function PinnedBanner({ message, owner, handle, crowded, onUnpin }: { message: LiveChatMessage; owner: boolean; handle: string; crowded: boolean; onUnpin: () => void }) {
  const [choice, setOpen] = useState<boolean | null>(null);
  const open = choice ?? !crowded;
  return (
    <Banner
      icon={<PinIcon className="size-5 shrink-0" />}
      label={`Pinned by @${handle}`}
      open={open}
      onToggle={() => setOpen(!open)}
      end={owner && <Options label="Unpin" icon={<PinIcon className="size-6" />} onPick={onUnpin} />}
    >
      <Said author={message.author} text={<EmojiText text={message.text} author={message.author.id} member={Boolean(message.badge)} render={(part) => chatText(part)} />} open={open} />
    </Banner>
  );
}

export function PollBanner({ poll, owner, onVote, onEnd }: { poll: LivePoll; owner: boolean; onVote: (option: number) => void; onEnd: () => void }) {
  const [open, setOpen] = useState(true);
  const results = owner || poll.mine !== null;
  const pct = (i: number) => (poll.total ? Math.round((poll.counts[i] / poll.total) * 100) : 0);
  return (
    <Banner icon={<Icon name="poll" size={20} />} label="Poll" open={open} onToggle={() => setOpen(!open)}>
      <p translate="no" className={`text-sm leading-5 font-medium break-words ${open ? "mt-1" : "truncate"}`}>{poll.question}</p>
      {open && (
        <>
          <div className="mt-3 space-y-2">
            {poll.options.map((option, i) =>
              results ? (
                <div key={i} className="relative h-9 overflow-hidden rounded-lg bg-chip">
                  <div className="absolute inset-y-0 left-0 bg-chip-hover transition-[width] duration-500" style={{ width: `${pct(i)}%` }} />
                  <div className={`relative flex h-full items-center gap-2 px-3 text-sm ${poll.mine === i ? "font-medium" : ""}`}>
                    <span className="min-w-0 flex-1 truncate">{option}</span>
                    {poll.mine === i && <Icon name="check" size={20} />}
                    <span className="tabular-nums">{pct(i)}%</span>
                  </div>
                </div>
              ) : (
                <button key={i} className="block h-9 w-full truncate rounded-lg border border-divider px-3 text-left text-sm hover:bg-chip-hover" onClick={() => onVote(i)}>
                  {option}
                </button>
              ),
            )}
          </div>
          <div className="mt-2 flex h-8 items-center text-xs leading-[18px] text-muted">
            <span className="flex-1">
              {poll.total.toLocaleString("en-US")} {poll.total === 1 ? "vote" : "votes"}
            </span>
            {owner && (
              <button className={link} onClick={onEnd}>
                End poll
              </button>
            )}
          </div>
        </>
      )}
    </Banner>
  );
}

export function GoalBanner({ goal, owner, crowded, onEnd }: { goal: LiveGoal; owner: boolean; crowded: boolean; onEnd: () => void }) {
  const [choice, setOpen] = useState<boolean | null>(null);
  const open = choice ?? !crowded;
  const reached = goal.raised >= goal.target;
  return (
    <Banner
      icon={<SuperChatIcon className="size-5 shrink-0" />}
      label={reached ? "Super Chat goal • Reached" : "Super Chat goal"}
      open={open}
      onToggle={() => setOpen(!open)}
      end={
        owner && (
          <button className={link} onClick={onEnd}>
            End goal
          </button>
        )
      }
    >
      {open && <p translate="no" className="mt-1 text-sm leading-5 font-medium break-words">{goal.label}</p>}
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-chip">
        <div className="h-full rounded-full bg-[#00bfa5] transition-[width] duration-500" style={{ width: `${Math.min(100, (goal.raised / goal.target) * 100)}%` }} />
      </div>
      <p className="mt-1 text-xs leading-[18px] text-muted tabular-nums">
        {formatMoney(goal.raised)} of {formatMoney(goal.target)}
      </p>
    </Banner>
  );
}

export function QnaBanner({
  prompt,
  question,
  channel,
  owner,
  crowded,
  onAsk,
  onAction,
}: {
  prompt: string;
  question: LiveQuestion | null;
  channel: { handle: string; name: string; avatar: string | null };
  owner?: boolean;
  crowded?: boolean;
  onAsk?: () => void;
  onAction?: (body: { op: "end" | "close" } | { op: "delete"; questionId: string }) => void;
}) {
  const [choice, setOpen] = useState<boolean | null>(null);
  const open = choice ?? !crowded;
  return (
    <Banner
      icon={<Icon name="help" size={20} />}
      label={question ? "Live Q&A • Answering now" : `Live Q&A • @${channel.handle}`}
      open={open}
      onToggle={() => setOpen(!open)}
      end={
        owner && (
          <>
            {question && <Options label="Delete" icon={<DeleteIcon className="size-6" />} onPick={() => onAction?.({ op: "delete", questionId: question.id })} />}
            <button className={link} onClick={() => onAction?.({ op: "end" })}>
              End Q&amp;A
            </button>
          </>
        )
      }
    >
      {question ? (
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <Said author={question.author} text={<span translate="no" className="text-sm leading-5 font-medium">{question.text}</span>} open={open} />
          </div>
          {owner && (
            <button className={`mt-1 ${link}`} onClick={() => onAction?.({ op: "close" })}>
              Close
            </button>
          )}
        </div>
      ) : (
        <div className="mt-1 flex items-start gap-3">
          <Avatar src={channel.avatar} name={channel.name} size={24} className="shrink-0" />
          <p className={`min-w-0 py-0.5 text-sm leading-5 font-medium break-words ${open ? "" : "truncate"}`}>{prompt}</p>
        </div>
      )}
      {open && onAsk && (
        <button className="mt-2 h-8 rounded-full bg-chip px-3 text-xs font-medium hover:bg-chip-hover" onClick={onAsk}>
          Ask a question
        </button>
      )}
    </Banner>
  );
}
