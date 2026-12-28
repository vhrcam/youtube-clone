"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { EmojiText } from "@/components/watch/emoji";
import { ArrowDownIcon, ChevronDownIcon, MoreVertIcon, PinIcon } from "@/components/watch/icons";
import { MemberBadge, PaidMessage } from "@/components/watch/Supers";
import { formatDuration } from "@/lib/format";
import { mentionText } from "./Mentions";
import type { LiveChatMessage } from "./useLiveViewer";

export type ChatMessage = LiveChatMessage & { offset?: number };
export type Moderate = (op: "remove" | "timeout" | "hide" | "pin" | "show" | "reject" | "manager" | "moderator", m: ChatMessage) => void;
type Person = { id: string; handle: string };
type View = "top" | "live" | "questions";

const VIEWS: Record<View, [title: string, text: string]> = {
  top: ["Top chat", "Some messages, such as potential spam, may not be visible"],
  live: ["Live chat", "All messages are visible"],
  questions: ["Questions", "Only you can see this list"],
};

const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const isText = (m: ChatMessage) => !m.kind || m.kind === "text";

function ModMenu({ m, owner, self, onModerate, canPin }: { m: ChatMessage; owner: boolean; self: boolean; onModerate: Moderate; canPin: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const pick = (op: Parameters<Moderate>[0]) => () => {
    close();
    onModerate(op, m);
  };
  return (
    <div ref={ref} className={`absolute top-0 right-2 ${open ? "z-10" : "opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100"}`}>
      <button aria-label="Chat actions" className="grid size-8 place-items-center rounded-full bg-bg hover:bg-chip-hover" onClick={() => setOpen(!open)}>
        <MoreVertIcon className="size-5" />
      </button>
      {open && (
        <MenuPanel className="top-8 right-0 w-max min-w-[220px]">
          {canPin && isText(m) && (
            <MenuItem icon={<PinIcon className="size-6" />} onClick={pick("pin")}>
              Pin
            </MenuItem>
          )}
          <MenuItem icon={<Icon name="trash" />} onClick={pick("remove")}>
            Remove
          </MenuItem>
          {!owner && !self && (
            <>
              <MenuItem icon={<Icon name="watchLater" />} onClick={pick("timeout")}>
                Put user in timeout
              </MenuItem>
              <MenuItem icon={<Icon name="personRemove" />} onClick={pick("hide")}>
                Hide user on this channel
              </MenuItem>
              {canPin && !m.moderator && (
                <>
                  <MenuItem icon={<Icon name="personAdd" />} onClick={pick("manager")}>
                    Add as managing moderator
                  </MenuItem>
                  <MenuItem icon={<Icon name="personAdd" />} onClick={pick("moderator")}>
                    Add as standard moderator
                  </MenuItem>
                </>
              )}
            </>
          )}
        </MenuPanel>
      )}
    </div>
  );
}

function Row({ m, owner, stamps, handle, actions, onReview }: { m: ChatMessage; owner: boolean; stamps: boolean; handle?: string; actions?: ReactNode; onReview?: Moderate }) {
  const time = stamps && (m.offset == null ? clock(m.createdAt) : formatDuration(m.offset));
  const badge = m.badge && (
    <span className="ml-1">
      <MemberBadge badge={m.badge} />
    </span>
  );
  if (m.poll) {
    return (
      <div className="group/row relative flex items-start px-6 py-2 text-[13px] leading-4 text-muted">
        {actions}
        <Icon name="poll" size={20} className="mr-4 shrink-0" />
        <div className="min-w-0 py-0.5 break-words">
          <p translate="no" className="font-medium text-text">{m.poll.question}</p>
          {m.poll.options.map((o, i) => (
            <p key={i} className="mt-1">
              <span translate="no">{o.text}</span> ({o.percent}%)
            </p>
          ))}
          <p className="mt-3">
            Poll complete: {m.poll.total.toLocaleString("en-US")} {m.poll.total === 1 ? "vote" : "votes"}
          </p>
        </div>
      </div>
    );
  }
  if (!isText(m) && !m.giftedBy) {
    return (
      <div className="group/row relative px-6 py-1">
        {actions}
        <PaidMessage m={m} stamp={time && <span className="mr-2 text-[11px] font-normal opacity-80">{time}</span>} />
      </div>
    );
  }
  return (
    <div className={`group/row relative flex items-start px-6 text-[13px] leading-4 ${m.held ? "my-1 bg-chip py-2" : "py-1"}`}>
      {!m.held && actions}
      <Avatar src={m.author.avatar} name={m.author.name} size={24} className="shrink-0" />
      <div className="ml-4 min-w-0 py-1 break-words">
        {time && <span className="mr-2 text-[11px] text-muted">{time}</span>}
        <span translate="no" className={`font-medium ${owner ? "rounded-sm bg-[#ffd600] px-1 text-[#0f0f0f]" : m.moderator ? "text-[#5e84f1]" : m.badge || m.giftedBy ? "text-[#2ba640]" : "text-muted"}`}>@{m.author.handle}</span>
        {m.moderator && !owner && <Icon name="wrench" size={16} className="ml-1 inline align-top text-[#5e84f1]" />}
        {badge}
        <span className={`ml-2 ${m.giftedBy ? "text-muted italic" : ""}`}>
          {m.giftedBy ? m.text : <EmojiText text={m.text} author={m.author.id} member={Boolean(m.badge)} render={(part) => mentionText(part, handle)} />}
        </span>
        {m.held && onReview && (
          <div className="mt-2 text-xs text-muted">
            <p>This message is held for review.</p>
            <div className="mt-2 -ml-3 flex gap-1 font-medium text-text">
              <button className="h-8 rounded-full px-3 hover:bg-chip-hover" onClick={() => onReview("show", m)}>
                Show
              </button>
              <button className="h-8 rounded-full px-3 hover:bg-chip-hover" onClick={() => onReview("reject", m)}>
                Hide
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatPanel({
  messages,
  ownerId,
  me,
  replay = false,
  bare = false,
  onClose,
  onPopout,
  footer,
  moderate,
  banner,
  ticker,
  questions,
  overlay,
}: {
  messages: ChatMessage[];
  ownerId: string;
  me?: Person | null;
  replay?: boolean;
  bare?: boolean;
  onClose?: () => void;
  onPopout?: () => void;
  footer?: ReactNode;
  moderate?: Moderate;
  banner?: ReactNode;
  ticker?: ReactNode;
  questions?: { id: string; list: ReactNode };
  overlay?: ReactNode;
}) {
  const [picked, setPicked] = useState<View>("top");
  const [menu, setMenu] = useState<"view" | "more" | null>(null);
  const [participants, setParticipants] = useState(false);
  const [stamps, setStamps] = useState(replay);
  const [stuck, setStuck] = useState(true);
  const [session, setSession] = useState(questions?.id);
  const list = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const menuRef = useDismiss<HTMLDivElement>(menu !== null, closeMenu);
  const suffix = replay ? " replay" : "";

  if (session !== questions?.id) {
    setSession(questions?.id);
    setPicked(questions ? "questions" : "top");
  }

  const asking = picked === "questions" && !participants;

  useLayoutEffect(() => {
    if (stuck && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, stuck, participants, asking]);

  const people = [...new Map(messages.map((m) => [m.author.id, m.author])).values()];
  const more: [label: string, run: () => void][] = [
    ["Participants", () => setParticipants(true)],
    ...(onPopout ? ([["Pop-out chat", onPopout]] as [string, () => void][]) : []),
    ["Toggle timestamps", () => setStamps((v) => !v)],
  ];

  return (
    <div className={`flex h-full flex-col overflow-hidden bg-bg ${bare ? "" : "rounded-xl border border-black/20 min-[1008px]:[.theater_&]:rounded-b-none dark:border-white/20"}`}>
      <div ref={menuRef} className="relative flex h-12 shrink-0 items-center border-b border-divider pr-1 pl-4">
        {participants ? (
          <>
            <button aria-label="Back" className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setParticipants(false)}>
              <Icon name="back" />
            </button>
            <span className="ml-2 text-base leading-[22px]">Participants</span>
          </>
        ) : (
          <>
            <button
              aria-haspopup="menu"
              aria-expanded={menu === "view"}
              className="-ml-2 flex h-10 items-center gap-1 rounded-lg px-2 text-base leading-[22px] hover:bg-chip-hover"
              onClick={() => setMenu(menu === "view" ? null : "view")}
            >
              {VIEWS[picked][0]}
              {suffix}
              <ChevronDownIcon className="size-6" />
            </button>
            <div className="flex-1" />
            <button aria-label="More options" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setMenu(menu === "more" ? null : "more")}>
              <MoreVertIcon className="size-6" />
            </button>
            {onClose && (
              <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
                <Icon name="close" />
              </button>
            )}
          </>
        )}
        {menu === "view" && (
          <MenuPanel className="top-11 left-2 w-[300px]">
            {(["top", "live", ...(questions ? (["questions"] as const) : [])] as View[]).map((view) => (
              <button
                key={view}
                role="menuitem"
                className={`block w-full px-4 py-2.5 text-left hover:bg-hover ${picked === view ? "bg-hover" : ""}`}
                onClick={() => {
                  setPicked(view);
                  setMenu(null);
                }}
              >
                <div className="text-sm leading-5">
                  {VIEWS[view][0]}
                  {suffix}
                </div>
                <div className="text-xs leading-[18px] text-muted">{VIEWS[view][1]}</div>
              </button>
            ))}
          </MenuPanel>
        )}
        {menu === "more" && (
          <MenuPanel className="top-11 right-2 w-[220px]">
            {more.map(([label, run]) => (
              <button
                key={label}
                role="menuitem"
                className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover"
                onClick={() => {
                  run();
                  setMenu(null);
                }}
              >
                {label}
              </button>
            ))}
          </MenuPanel>
        )}
      </div>

      {!participants && ticker}
      {!participants && banner}
      <div className="relative min-h-0 flex-1">
        {asking && questions ? (
          questions.list
        ) : (
          <div
            ref={list}
            className="h-full overflow-y-auto py-2"
            onScroll={(e) => {
              const el = e.currentTarget;
              setStuck(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
            }}
          >
            {participants ? (
              people.map((p) => (
                <Link key={p.id} href={`/@${p.handle}`} className="flex items-center px-6 py-2 text-[13px] leading-4 hover:bg-hover">
                  <Avatar src={p.avatar} name={p.name} size={24} />
                  <span translate="no" className={`ml-4 font-medium ${p.id === ownerId ? "rounded-sm bg-[#ffd600] px-1 text-[#0f0f0f]" : "text-muted"}`}>@{p.handle}</span>
                </Link>
              ))
            ) : (
              <>
                {!replay && (
                  <div className="flex items-start px-6 py-2 text-[13px] leading-4 text-muted">
                    <Icon name="info" size={20} className="mr-4 shrink-0" />
                    <p className="py-0.5">
                      Welcome to live chat! Remember to guard your privacy and abide by our community guidelines.{" "}
                      <a href="https://support.google.com/youtube/answer/2853856?hl=en#safe" target="_blank" rel="noreferrer" className="font-medium text-blue uppercase">
                        Learn more
                      </a>
                    </p>
                  </div>
                )}
                {messages.map((m) => (
                  <Row
                    key={m.id}
                    m={m}
                    owner={m.author.id === ownerId}
                    stamps={stamps}
                    handle={me?.handle}
                    actions={moderate && <ModMenu m={m} owner={m.author.id === ownerId} self={m.author.id === me?.id} canPin={me?.id === ownerId} onModerate={moderate} />}
                    onReview={moderate}
                  />
                ))}
              </>
            )}
          </div>
        )}
        {!stuck && !asking && (
          <button
            aria-label="Jump to bottom"
            className="absolute bottom-3 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full bg-menu shadow-[0_1px_4px_rgba(0,0,0,0.3)]"
            onClick={() => setStuck(true)}
          >
            <ArrowDownIcon className="size-5" />
          </button>
        )}
        {!participants && !asking && overlay}
      </div>

      {footer && <div className="relative shrink-0 border-t border-divider">{footer}</div>}
    </div>
  );
}
