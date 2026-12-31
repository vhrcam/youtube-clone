"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import JoinButton from "@/components/channel/JoinButton";
import { Icon } from "@/components/icons";
import { GoalBanner, liveAction, PinnedBanner, PollBanner, QnaBanner } from "@/components/live/Banners";
import { AddMenu, type Adding, AskForm, GoalForm, PollForm, QnaForm } from "@/components/live/ChatAdd";
import ChatPanel, { type ChatMessage, type Moderate } from "@/components/live/ChatPanel";
import { matchPeople, MentionList, mentionQuery } from "@/components/live/Mentions";
import Questions from "@/components/live/Questions";
import Reactions from "@/components/live/Reactions";
import TimeoutDialog from "@/components/live/TimeoutDialog";
import { useBlocks } from "@/components/live/useBlocks";
import { useLiveEvents } from "@/components/live/useLiveEvents";
import { useLiveChat } from "@/components/live/useLiveViewer";
import { usePremiereClock } from "@/components/player/premiere";
import { liveStore, mediaTime, playerStore, setChatHidden } from "@/components/player/store";
import { toast } from "@/components/Toast";
import { canModerate } from "@/lib/actions/community";
import type { QnaReplay } from "@/lib/qna";
import { pinnedAs } from "@/lib/supers";
import { timeoutLabel } from "@/lib/timeouts";
import { EmojiContext, EmojiPicker, type EmojiSet } from "./emoji";
import { EmojiIcon, SendIcon, SuperChatIcon } from "./icons";
import { MilestonePanel, milestoneLabel, SuperPanel, Tickers } from "./Supers";

type Person = { id: string; handle: string; name: string; avatar: string | null };

export type ChatMembership = { member: boolean; gift: { price: number; level: string } | null; milestone: { months: number } | null };

type ChatProps = {
  videoId: string;
  owner: Person;
  me: { signedIn: boolean; channel: Person | null };
  supers?: { chat: boolean; stickers: boolean; channel: string };
  emojiSet?: EmojiSet;
  membership?: ChatMembership;
};

const useChatHidden = () => [useSyncExternalStore(playerStore.subscribe, () => playerStore.get().chatHidden, () => false), setChatHidden] as const;

function ShowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button data-hidden="" className="h-10 w-full rounded-full border border-divider text-sm font-medium hover:bg-chip-hover" onClick={onClick}>
      {label}
    </button>
  );
}

export default function LiveChat({ videoId, owner, ended, me, supers, emojiSet, membership, popout = false, readOnly = false }: ChatProps & { ended: boolean; popout?: boolean; readOnly?: boolean }) {
  const router = useRouter();
  const live = useSyncExternalStore(liveStore.subscribe, liveStore.get, () => null);
  const endedHere = live?.id === videoId && live.status === "ended";
  const chat = useLiveChat(videoId, !endedHere);
  const { send, settings, poll, vote, gift, qna, ask, pinned, goal } = chat;
  const { heard, viewing, dialog } = useBlocks(me.signedIn);
  const messages = heard(chat.messages);
  const tickers = heard(chat.tickers);
  const over = ended || endedHere || (popout && chat.ended);
  const [paying, setPaying] = useState(false);
  const [milestone, setMilestone] = useState(false);
  const [celebrated, setCelebrated] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [moderator, setModerator] = useState(false);
  const [hidden, setHidden] = useChatHidden();
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [form, setForm] = useState<Adding | "ask" | null>(null);
  const [caret, setCaret] = useState<number | null>(null);
  const [option, setOption] = useState(0);
  const [channel, setChannel] = useState(me.channel);
  const [offender, setOffender] = useState<ChatMessage | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const own = channel?.id === owner.id;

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
    canModerate(owner.id).then((yes) => live && setModerator(yes));
    return () => {
      live = false;
    };
  }, [channel, owner.id]);

  const moderate: Moderate = async (op, m) => {
    if (op === "timeout") return setOffender(m);
    if (!(await liveAction(videoId, "moderate", { op, messageId: m.id, channelId: m.author.id }))) return;
    if (op === "hide") toast("User hidden from channel");
  };

  const timeout = async (m: ChatMessage, seconds: number) => {
    if (await liveAction(videoId, "moderate", { op: "timeout", messageId: m.id, channelId: m.author.id, seconds })) toast(`@${m.author.handle} was put in timeout for ${timeoutLabel(seconds)}`);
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

  const withChannel = async () => {
    if (channel) return true;
    const made = await openCreateChannel();
    if (made) setChannel(made);
    return Boolean(made);
  };

  const submit = async () => {
    const value = text.trim();
    if (!value || !(await withChannel())) return;
    setText("");
    setCaret(null);
    setEmoji(false);
    const result = await send(value);
    if ("error" in result && result.error) {
      toast(result.error);
      setText(value);
    }
  };

  const canPay = Boolean(supers && (supers.chat || supers.stickers || membership?.gift) && !own);
  const locked = Boolean(settings.membersOnly && !membership?.member && !moderator && !own);

  const openPay = async () => {
    if (!(await withChannel())) return;
    setEmoji(false);
    setPaying(true);
  };

  const signIn = `/signin?next=${encodeURIComponent(`/watch?v=${videoId}`)}`;

  const openAsk = async () => {
    if (!me.signedIn) return router.push(signIn);
    if (!(await withChannel())) return;
    setEmoji(false);
    setForm("ask");
  };

  const insert = (value: string, from: number, to: number) => {
    const el = input.current;
    setText((text.slice(0, from) + value + text.slice(to)).slice(0, 200));
    setCaret(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from + value.length, from + value.length);
    });
  };

  const addEmoji = (e: string) => {
    const at = input.current?.selectionStart ?? text.length;
    insert(e, at, input.current?.selectionEnd ?? at);
  };

  const mention = caret === null ? null : mentionQuery(text, caret);
  const people = mention ? matchPeople([...new Map([owner, ...messages.map((m) => m.author)].map((p) => [p.id, p])).values()], mention.query, channel?.id ?? null) : [];
  const addMention = (p: Person) => mention && insert(`${p.handle} `, mention.from, mention.from + mention.query.length);

  const popOut = () => {
    window.open(`/live_chat?is_popout=1&v=${videoId}`, "", "popup,width=400,height=640");
    setHidden(true);
  };

  if (hidden) return <ShowButton label="Show chat" onClick={() => setHidden(false)} />;

  const footer = readOnly ? null : over ? (
    <p className="px-6 py-4 text-center text-[13px] leading-4 text-muted">Chat is disabled for this live stream.</p>
  ) : !me.signedIn ? (
    <div className="flex justify-center px-6 py-4">
      <Link
        href={signIn}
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
  ) : form === "poll" ? (
    <PollForm videoId={videoId} onClose={() => setForm(null)} />
  ) : form === "qna" ? (
    <QnaForm videoId={videoId} onClose={() => setForm(null)} />
  ) : form === "goal" ? (
    <GoalForm videoId={videoId} onClose={() => setForm(null)} />
  ) : form === "ask" && qna ? (
    <AskForm
      prompt={qna.prompt}
      handle={owner.handle}
      onClose={() => setForm(null)}
      onAsk={async (value) => {
        const result = await ask(value);
        toast("error" in result ? (result.error ?? "") : "Question sent");
        return !("error" in result);
      }}
    />
  ) : locked ? (
    <div className="flex flex-col items-center gap-3 px-6 py-4 text-center">
      <p className="text-[13px] leading-4 text-muted">Members-only mode is on. Join this channel to chat.</p>
      <JoinButton channel={{ id: owner.id, name: owner.name }} signedIn member={false} />
    </div>
  ) : (
    <form
      className="px-6 pt-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {emoji && <EmojiPicker className="absolute inset-x-0 bottom-full z-20 border-t border-divider bg-bg p-3" onPick={addEmoji} />}
      {!emoji && people.length > 0 && <MentionList people={people} active={Math.min(option, people.length - 1)} onPick={addMention} />}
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
        onChange={(e) => {
          setText(e.target.value);
          setCaret(e.target.selectionStart);
          setOption(0);
        }}
        onKeyDown={(e) => {
          if (!people.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") setOption((option + (e.key === "ArrowDown" ? 1 : people.length - 1)) % people.length);
          else if (e.key === "Enter" || e.key === "Tab") addMention(people[Math.min(option, people.length - 1)]);
          else if (e.key === "Escape") setCaret(null);
          else return;
          e.preventDefault();
        }}
        onBlur={() => setCaret(null)}
        onPointerDown={() => !channel && void withChannel()}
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
        {own && (
          <AddMenu
            polling={poll !== null}
            asking={qna !== null}
            goals={chat.goals && goal === null}
            onPick={(what) => {
              setEmoji(false);
              setForm(what);
            }}
          />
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
        ownerId={owner.id}
        me={channel}
        bare={popout}
        onClose={popout ? undefined : () => setHidden(true)}
        onPopout={popout || over ? undefined : popOut}
        moderate={moderator && !over ? moderate : undefined}
        viewing={viewing}
        ticker={!over && <Tickers items={tickers} now={now} />}
        banner={
          !over && (
            <>
              {poll && (
                <PollBanner
                  key={poll.id}
                  poll={poll}
                  owner={own}
                  onEnd={() => void liveAction(videoId, "poll", { end: true })}
                  onVote={(choice) =>
                    void vote(choice).then((r) => {
                      if ("error" in r && r.error) toast(r.error);
                    })
                  }
                />
              )}
              {qna && (
                <QnaBanner
                  key={qna.id}
                  prompt={qna.prompt}
                  question={qna.question && (heard([qna.question])[0] ?? null)}
                  channel={owner}
                  owner={own}
                  crowded={poll !== null}
                  onAsk={own || locked || readOnly || form === "ask" ? undefined : () => void openAsk()}
                  onAction={(body) => void liveAction(videoId, "qna", body)}
                />
              )}
              {goal && <GoalBanner key={goal.id} goal={goal} owner={own} crowded={poll !== null || qna !== null} onEnd={() => void liveAction(videoId, "goal", { end: true })} />}
              {pinned && heard([pinned]).length > 0 && <PinnedBanner key={pinned.id} message={pinned} owner={own} handle={owner.handle} crowded={poll !== null || qna !== null} onUnpin={() => void liveAction(videoId, "moderate", { op: "unpin" })} />}
            </>
          )
        }
        questions={own && qna && !over ? { id: qna.id, list: <Questions videoId={videoId} qna={qna} /> } : undefined}
        overlay={!over && settings.reactions !== false && <Reactions videoId={videoId} canSend={me.signedIn && !readOnly} />}
        footer={
          <>
            {notice}
            {footer}
          </>
        }
      />
      {offender && <TimeoutDialog handle={offender.author.handle} onPick={(seconds) => timeout(offender, seconds)} onClose={() => setOffender(null)} />}
      {dialog}
    </EmojiContext>
  );
}

function upTo(messages: ChatMessage[], t: number) {
  let lo = 0;
  let hi = messages.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((messages[mid].offset ?? 0) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function ChatReplay({ videoId, owner, me, emojiSet }: Pick<ChatProps, "videoId" | "owner" | "me" | "emojiSet">) {
  const [hidden, setHidden] = useChatHidden();
  const { heard, viewing, dialog } = useBlocks(me.signedIn);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessions, setSessions] = useState<QnaReplay[]>([]);
  const [t, setT] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/watch/chat?v=${encodeURIComponent(videoId)}`)
      .then((r) => r.json())
      .then((d: { messages?: ChatMessage[]; qna?: QnaReplay[] }) => {
        if (cancelled) return;
        setMessages(d.messages ?? []);
        setSessions(d.qna ?? []);
      })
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

  const end = upTo(messages, t);
  const during = (x: { from: number; to: number }) => t >= x.from && t < x.to;
  const qna = sessions.find(during);
  return (
    <EmojiContext value={emojiSet ?? null}>
      <ChatPanel
        messages={heard(messages.slice(Math.max(0, end - 200), end))}
        ownerId={owner.id}
        me={me.channel}
        viewing={viewing}
        replay
        onClose={() => setHidden(true)}
        ticker={<Tickers items={heard(messages.slice(0, end).filter((m) => pinnedAs(m).pin)).map((m) => ({ ...m, createdAt: (m.offset ?? 0) * 1000 }))} now={t * 1000} />}
        banner={qna && <QnaBanner key={qna.id} prompt={qna.prompt} question={qna.questions.findLast(during) ?? null} channel={owner} />}
      />
      {dialog}
    </EmojiContext>
  );
}

export function PremiereChat({ at, duration, now, ...chat }: ChatProps & { at: number; duration: number; now: number }) {
  const { phase } = usePremiereClock(at, duration, now, 5000);
  return phase ? <LiveChat {...chat} ended={false} /> : <ChatReplay videoId={chat.videoId} owner={chat.owner} me={chat.me} emojiSet={chat.emojiSet} />;
}
