"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { useLiveEvents } from "@/components/live/useLiveEvents";
import { useLiveChat, type LiveChatMessage, type LivePoll } from "@/components/live/useLiveViewer";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { usePremiereClock } from "@/components/player/premiere";
import { liveStore, mediaTime } from "@/components/player/store";
import { toast } from "@/components/Toast";
import { canModerate } from "@/lib/actions/community";
import { formatDuration } from "@/lib/format";
import { ArrowDownIcon, ChevronDownIcon, EmojiIcon, MoreVertIcon, SendIcon, SuperChatIcon } from "./icons";
import { EmojiContext, EmojiPicker, type EmojiSet, EmojiText } from "./emoji";
import JoinButton from "@/components/channel/JoinButton";
import { MemberBadge, MilestonePanel, milestoneLabel, PaidMessage, SuperPanel, Tickers } from "./Supers";

type Me = { signedIn: boolean; channel: { id: string; handle: string; name: string; avatar: string | null } | null };

type Supers = { chat: boolean; stickers: boolean; channel: string };

export type ChatMembership = { member: boolean; gift: { price: number; level: string } | null; milestone: { months: number } | null };

type Message = LiveChatMessage & { offset?: number };

const SORTS = [
  { id: "top", title: "Top chat", text: "Some messages, such as potential spam, may not be visible" },
  { id: "live", title: "Live chat", text: "All messages are visible" },
] as const;

const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function PollBanner({ poll, onVote }: { poll: LivePoll; onVote: (option: number) => void }) {
  const [open, setOpen] = useState(!poll.ended);
  const results = poll.ended || poll.mine !== null;
  const pct = (i: number) => (poll.total ? Math.round((poll.counts[i] / poll.total) * 100) : 0);
  return (
    <div className="shrink-0 border-b border-divider px-4 pt-2 pb-3">
      <div className="flex items-center gap-2 text-[13px] leading-4 text-muted">
        <Icon name="poll" size={20} />
        <span className="flex-1">{poll.ended ? "Poll ended" : "Poll"}</span>
        <button aria-label={open ? "Collapse" : "Expand"} className="grid size-8 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setOpen(!open)}>
          <Icon name={open ? "chevronUp" : "chevronDown"} />
        </button>
      </div>
      <p className={`text-sm leading-5 font-medium ${open ? "mt-1" : "truncate"}`}>{poll.question}</p>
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
          <p className="mt-2 text-xs leading-[18px] text-muted">
            {poll.total.toLocaleString("en-US")} {poll.total === 1 ? "vote" : "votes"}
          </p>
        </>
      )}
    </div>
  );
}

type Moderate = (op: "remove" | "timeout" | "hide", m: Message) => void;

function ModMenu({ m, owner, self, onModerate }: { m: Message; owner: boolean; self: boolean; onModerate: Moderate }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const pick = (op: "remove" | "timeout" | "hide") => () => {
    close();
    onModerate(op, m);
  };
  return (
    <div ref={ref} className={`absolute top-0 right-2 ${open ? "" : "opacity-0 group-hover/row:opacity-100"}`}>
      <button aria-label="Chat actions" className="grid size-8 place-items-center rounded-full bg-bg hover:bg-chip-hover" onClick={() => setOpen(!open)}>
        <MoreVertIcon className="size-5" />
      </button>
      {open && (
        <MenuPanel className="top-8 right-0 w-max min-w-[220px]">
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
            </>
          )}
        </MenuPanel>
      )}
    </div>
  );
}

function Row({ m, owner, stamps, actions }: { m: Message; owner: boolean; stamps: boolean; actions?: ReactNode }) {
  const stamp = stamps && <span className="mr-2 text-[11px] font-normal opacity-80">{m.offset == null ? clock(m.createdAt) : formatDuration(m.offset)}</span>;
  if (m.kind === "member" && m.giftedBy) {
    return (
      <div className="group/row relative flex items-start px-6 py-1 text-[13px] leading-4">
        {actions}
        <Avatar src={m.author.avatar} name={m.author.name} size={24} className="shrink-0" />
        <div className="ml-4 min-w-0 py-1 break-words">
          {stamps && <span className="mr-2 text-[11px] text-muted">{m.offset == null ? clock(m.createdAt) : formatDuration(m.offset)}</span>}
          <span className="font-medium text-[#2ba640]">@{m.author.handle}</span>
          {m.badge && (
            <span className="ml-1">
              <MemberBadge badge={m.badge} />
            </span>
          )}
          <span className="ml-2 text-muted italic">{m.text}</span>
        </div>
      </div>
    );
  }
  if (m.kind && m.kind !== "text") {
    return (
      <div className="group/row relative px-6 py-1">
        {actions}
        <PaidMessage m={m} stamp={stamp} />
      </div>
    );
  }
  return (
    <div className="group/row relative flex items-start px-6 py-1 text-[13px] leading-4">
      {actions}
      <Avatar src={m.author.avatar} name={m.author.name} size={24} className="shrink-0" />
      <div className="ml-4 min-w-0 py-1 break-words">
        {stamps && <span className="mr-2 text-[11px] text-muted">{m.offset == null ? clock(m.createdAt) : formatDuration(m.offset)}</span>}
        <span className={`font-medium ${owner ? "rounded-sm bg-[#ffd600] px-1 text-[#0f0f0f]" : m.badge ? "text-[#2ba640]" : "text-muted"}`}>@{m.author.handle}</span>
        {m.badge && (
          <span className="ml-1">
            <MemberBadge badge={m.badge} />
          </span>
        )}
        <span className="ml-2">
          <EmojiText text={m.text} author={m.author.id} member={Boolean(m.badge)} />
        </span>
      </div>
    </div>
  );
}

function ShowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button data-hidden="" className="h-10 w-full rounded-full border border-divider text-sm font-medium hover:bg-chip-hover" onClick={onClick}>
      {label}
    </button>
  );
}

function ChatPanel({
  messages,
  ownerId,
  replay,
  onClose,
  footer,
  moderate,
  selfId,
  banner,
  ticker,
}: {
  messages: Message[];
  ownerId: string;
  replay: boolean;
  onClose: () => void;
  footer: ReactNode;
  moderate?: Moderate;
  selfId?: string | null;
  banner?: ReactNode;
  ticker?: ReactNode;
}) {
  const [sort, setSort] = useState<"top" | "live">("top");
  const [menu, setMenu] = useState<"sort" | "more" | null>(null);
  const [participants, setParticipants] = useState(false);
  const [stamps, setStamps] = useState(replay);
  const [stuck, setStuck] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const menuRef = useDismiss<HTMLDivElement>(menu !== null, closeMenu);
  const suffix = replay ? " replay" : "";

  useLayoutEffect(() => {
    if (stuck && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, stuck, participants]);

  const people = [...new Map(messages.map((m) => [m.author.id, m.author])).values()];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-black/20 bg-bg min-[1008px]:[.theater_&]:rounded-b-none dark:border-white/20">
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
              className="-ml-2 flex h-10 items-center gap-1 rounded-lg px-2 text-base leading-[22px] hover:bg-chip-hover"
              onClick={() => setMenu(menu === "sort" ? null : "sort")}
            >
              {sort === "top" ? "Top chat" : "Live chat"}
              {suffix}
              <ChevronDownIcon className="size-6" />
            </button>
            <div className="flex-1" />
            <button aria-label="More options" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setMenu(menu === "more" ? null : "more")}>
              <MoreVertIcon className="size-6" />
            </button>
            <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
              <Icon name="close" />
            </button>
          </>
        )}
        {menu === "sort" && (
          <MenuPanel className="top-11 left-2 w-[300px]">
            {SORTS.map((s) => (
              <button
                key={s.id}
                className={`block w-full px-4 py-2.5 text-left hover:bg-hover ${sort === s.id ? "bg-hover" : ""}`}
                onClick={() => {
                  setSort(s.id);
                  setMenu(null);
                }}
              >
                <div className="text-sm leading-5">
                  {s.title}
                  {suffix}
                </div>
                <div className="text-xs leading-[18px] text-muted">{s.text}</div>
              </button>
            ))}
          </MenuPanel>
        )}
        {menu === "more" && (
          <MenuPanel className="top-11 right-2 w-[220px]">
            {(
              [
                ["Participants", () => setParticipants(true)],
                ["Toggle timestamps", () => setStamps((v) => !v)],
              ] as const
            ).map(([label, run]) => (
              <button
                key={label}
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
                <span className={`ml-4 font-medium ${p.id === ownerId ? "rounded-sm bg-[#ffd600] px-1 text-[#0f0f0f]" : "text-muted"}`}>@{p.handle}</span>
              </Link>
            ))
          ) : (
            <>
              {!replay && (
                <div className="flex items-start px-6 py-2 text-[13px] leading-4 text-muted">
                  <Icon name="info" size={20} className="mr-4 shrink-0" />
                  <p className="py-0.5">
                    Welcome to live chat! Remember to guard your privacy and abide by our community guidelines.{" "}
                    <Link href="/unavailable" className="font-medium text-blue uppercase">
                      Learn more
                    </Link>
                  </p>
                </div>
              )}
              {messages.map((m) => (
                <Row
                  key={m.id}
                  m={m}
                  owner={m.author.id === ownerId}
                  stamps={stamps}
                  actions={moderate && <ModMenu m={m} owner={m.author.id === ownerId} self={m.author.id === selfId} onModerate={moderate} />}
                />
              ))}
            </>
          )}
        </div>
        {!stuck && (
          <button
            aria-label="Jump to bottom"
            className="absolute bottom-3 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full bg-menu shadow-[0_1px_4px_rgba(0,0,0,0.3)]"
            onClick={() => setStuck(true)}
          >
            <ArrowDownIcon className="size-5" />
          </button>
        )}
      </div>

      {footer && <div className="relative shrink-0 border-t border-divider">{footer}</div>}
    </div>
  );
}

export default function LiveChat({
  videoId,
  ownerId,
  ended,
  me,
  supers,
  emojiSet,
  membership,
}: {
  videoId: string;
  ownerId: string;
  ended: boolean;
  me: Me;
  supers?: Supers;
  emojiSet?: EmojiSet;
  membership?: ChatMembership;
}) {
  const router = useRouter();
  const live = useSyncExternalStore(liveStore.subscribe, liveStore.get, () => null);
  const endedHere = live?.id === videoId && live.status === "ended";
  const over = ended || endedHere;
  const { messages, send, settings, poll, vote, tickers, gift } = useLiveChat(videoId, !endedHere);
  const [paying, setPaying] = useState(false);
  const [milestone, setMilestone] = useState(false);
  const [celebrated, setCelebrated] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [moderator, setModerator] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [channel, setChannel] = useState(me.channel);
  const input = useRef<HTMLInputElement>(null);

  useLiveEvents([`live:${videoId}`], (event) => event === "replay" && router.refresh(), over);

  const ticking = tickers.length > 0;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  useEffect(() => {
    if (!channel) return;
    let live = true;
    canModerate(ownerId).then((yes) => live && setModerator(yes));
    return () => {
      live = false;
    };
  }, [channel, ownerId]);

  const moderate: Moderate = async (op, m) => {
    const res = await fetch(`/api/live/${videoId}/moderate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ op, messageId: m.id, channelId: m.author.id }),
    });
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    if (d.error) return toast(d.error);
    if (op === "timeout") toast(`@${m.author.handle} was put in timeout for 5 minutes`);
    if (op === "hide") toast("User hidden from channel");
  };

  const modes = [settings.membersOnly && "Members-only mode", settings.subscribersOnly && "Subscribers-only mode", settings.slow > 0 && `Slow mode is on. Send a message every ${settings.slow} seconds.`].filter(Boolean) as string[];
  const notice = modes.length > 0 && !over && (
    <div className="flex items-start gap-3 border-b border-divider px-6 py-2 text-[13px] leading-4 text-muted">
      <Icon name="info" size={20} className="shrink-0" />
      <div className="space-y-1 py-0.5">
        {modes.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
    </div>
  );

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    if (!channel) {
      const made = await openCreateChannel();
      if (!made) return;
      setChannel(made);
    }
    setText("");
    setEmoji(false);
    const result = await send(value);
    if ("error" in result && result.error) {
      toast(result.error);
      setText(value);
    }
  };

  const canPay = Boolean(supers && (supers.chat || supers.stickers || membership?.gift) && channel?.id !== ownerId);
  const locked = Boolean(settings.membersOnly && !membership?.member && !moderator && channel?.id !== ownerId);

  const openPay = async () => {
    if (!channel) {
      const made = await openCreateChannel();
      if (!made) return;
      setChannel(made);
    }
    setEmoji(false);
    setPaying(true);
  };

  const addEmoji = (e: string) => {
    const el = input.current;
    const at = el?.selectionStart ?? text.length;
    setText((text.slice(0, at) + e + text.slice(el?.selectionEnd ?? at)).slice(0, 200));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + e.length, at + e.length);
    });
  };

  if (hidden) return <ShowButton label="Show chat" onClick={() => setHidden(false)} />;

  const footer = over ? (
    <p className="px-6 py-4 text-center text-[13px] leading-4 text-muted">Chat is disabled for this live stream.</p>
  ) : !me.signedIn ? (
    <div className="flex justify-center px-6 py-4">
      <Link
        href={`/signin?next=${encodeURIComponent(`/watch?v=${videoId}`)}`}
        className="flex h-9 items-center rounded-full border border-divider px-4 text-sm font-medium text-blue hover:border-transparent hover:bg-blue-hover"
      >
        Sign in to chat
      </Link>
    </div>
  ) : paying && supers && channel ? (
    <SuperPanel
      channelName={supers.channel}
      me={{ name: channel.name, handle: channel.handle, avatar: channel.avatar }}
      supers={supers}
      gift={membership?.gift ?? null}
      onClose={() => setPaying(false)}
      onSend={async (value, paid) => {
        const result = await send(value, paid);
        if ("error" in result && result.error) {
          toast(result.error);
          return false;
        }
        return true;
      }}
      onGift={async (count) => {
        const result = await gift(count);
        if ("error" in result) {
          toast(result.error ?? "Something went wrong. Try again later.");
          return false;
        }
        toast(`Sent ${result.sent} gift ${result.sent === 1 ? "membership" : "memberships"}`);
        return true;
      }}
    />
  ) : milestone && membership?.milestone && channel ? (
    <MilestonePanel
      months={membership.milestone.months}
      me={{ name: channel.name, handle: channel.handle, avatar: channel.avatar }}
      onClose={() => setMilestone(false)}
      onSend={async (value) => {
        const result = await send(value, { milestone: true });
        if ("error" in result && result.error) {
          toast(result.error);
          return false;
        }
        setCelebrated(true);
        return true;
      }}
    />
  ) : locked ? (
    <div className="flex flex-col items-center gap-3 px-6 py-4 text-center">
      <p className="text-[13px] leading-4 text-muted">Members-only mode is on. Join this channel to chat.</p>
      <JoinButton channel={{ id: ownerId, name: supers?.channel ?? "" }} signedIn member={false} />
    </div>
  ) : (
    <form
      className="px-6 pt-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {emoji && <EmojiPicker className="absolute inset-x-0 bottom-full border-t border-divider bg-bg p-3" onPick={addEmoji} />}
      {membership?.milestone && !celebrated && (
        <button
          type="button"
          className="mb-3 flex h-8 items-center rounded-full bg-[#0f9d58] px-3 text-xs font-medium text-white hover:bg-[#0a8043]"
          onClick={() => {
            setEmoji(false);
            setMilestone(true);
          }}
        >
          {milestoneLabel(membership.milestone.months)} · Send a Member Milestone Chat
        </button>
      )}
      <div className="flex items-center gap-4">
        <Avatar src={channel?.avatar ?? null} name={channel?.name ?? "?"} size={24} />
        <span className="text-[13px] leading-4 font-medium text-muted">{channel ? `@${channel.handle}` : "Create a channel to chat"}</span>
      </div>
      <input
        ref={input}
        value={text}
        maxLength={200}
        placeholder="Chat..."
        className="mt-1 ml-10 block w-[calc(100%-40px)] border-b border-divider bg-transparent py-1 text-sm leading-5 outline-none placeholder:text-muted focus:border-current"
        onChange={(e) => setText(e.target.value)}
        onPointerDown={() => !channel && void openCreateChannel().then((made) => made && setChannel(made))}
      />
      <div className="mt-1 flex items-center">
        <button
          type="button"
          aria-label="Emoji"
          className={`-ml-2 grid size-10 place-items-center rounded-full hover:bg-chip-hover ${emoji ? "text-blue" : "text-muted"}`}
          onClick={() => setEmoji((v) => !v)}
        >
          <EmojiIcon className="size-6" />
        </button>
        {canPay && (
          <button type="button" aria-label="Show your support" title="Show your support" className="grid size-10 place-items-center rounded-full text-muted hover:bg-chip-hover" onClick={() => void openPay()}>
            <SuperChatIcon className="size-6" />
          </button>
        )}
        <div className="flex-1" />
        <span className="mr-2 text-xs text-muted tabular-nums">{text.length}/200</span>
        <button
          type="submit"
          aria-label="Send"
          disabled={!text.trim()}
          className="grid size-10 place-items-center rounded-full text-muted hover:bg-chip-hover disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <SendIcon className="size-6" />
        </button>
      </div>
    </form>
  );

  return (
    <EmojiContext value={emojiSet ?? null}>
      <ChatPanel
        messages={messages}
        ownerId={ownerId}
        replay={false}
        onClose={() => setHidden(true)}
        footer={
          <>
            {notice}
            {footer}
          </>
        }
        moderate={moderator && !over ? moderate : undefined}
        banner={
          poll && (
            <PollBanner
              key={`${poll.id}:${poll.ended}`}
              poll={poll}
              onVote={(option) =>
                void vote(option).then((r) => {
                  if ("error" in r && r.error) toast(r.error);
                })
              }
            />
          )
        }
        selfId={channel?.id ?? null}
        ticker={!over && <Tickers items={tickers} now={now} />}
      />
    </EmojiContext>
  );
}

function upTo(messages: Message[], t: number) {
  let lo = 0;
  let hi = messages.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((messages[mid].offset ?? 0) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function ChatReplay({ videoId, ownerId, emojiSet }: { videoId: string; ownerId: string; emojiSet?: EmojiSet }) {
  const [hidden, setHidden] = useState(false);
  const [all, setAll] = useState<Message[]>([]);
  const [t, setT] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/watch/chat?v=${encodeURIComponent(videoId)}`)
      .then((r) => r.json())
      .then((d: { messages?: Message[] }) => !cancelled && setAll(d.messages ?? []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  useEffect(() => {
    if (hidden) return;
    const timer = setInterval(() => setT(Math.floor(mediaTime())), 250);
    return () => clearInterval(timer);
  }, [hidden]);

  if (hidden) return <ShowButton label="Show chat replay" onClick={() => setHidden(false)} />;

  const end = upTo(all, t);
  return (
    <EmojiContext value={emojiSet ?? null}>
      <ChatPanel messages={all.slice(Math.max(0, end - 200), end)} ownerId={ownerId} replay onClose={() => setHidden(true)} footer={null} />
    </EmojiContext>
  );
}

export function PremiereChat({
  videoId,
  ownerId,
  at,
  duration,
  now,
  me,
  supers,
  emojiSet,
  membership,
}: {
  videoId: string;
  ownerId: string;
  at: number;
  duration: number;
  now: number;
  me: Me;
  supers?: Supers;
  emojiSet?: EmojiSet;
  membership?: ChatMembership;
}) {
  const { phase } = usePremiereClock(at, duration, now, 5000);
  return phase ? (
    <LiveChat videoId={videoId} ownerId={ownerId} ended={false} me={me} supers={supers} emojiSet={emojiSet} membership={membership} />
  ) : (
    <ChatReplay videoId={videoId} ownerId={ownerId} emojiSet={emojiSet} />
  );
}
