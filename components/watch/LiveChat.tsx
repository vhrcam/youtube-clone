"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { useLiveEvents } from "@/components/live/useLiveEvents";
import { useLiveChat, type LiveChatMessage } from "@/components/live/useLiveViewer";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { liveStore } from "@/components/player/store";
import { toast } from "@/components/Toast";
import { ArrowDownIcon, ChevronDownIcon, EmojiIcon, MoreVertIcon, SendIcon } from "./icons";

type Me = { signedIn: boolean; channel: { id: string; handle: string; name: string; avatar: string | null } | null };

type Props = { videoId: string; ownerId: string; ended: boolean; me: Me };

const EMOJI = "😀 😂 🤣 😊 😍 🥰 😎 🤔 😮 😢 😭 😡 👍 👎 👏 🙌 🙏 💪 👋 🤝 ❤️ 🧡 💛 💚 💙 💜 🔥 ✨ 🎉 💯 ✅ ❌ 👀 🚀 🌟 🎶 🎮 ⚽ 🍕 ☕".split(" ");

const SORTS = [
  { id: "top", title: "Top chat", text: "Some messages, such as potential spam, may not be visible" },
  { id: "live", title: "Live chat", text: "All messages are visible" },
] as const;

const time = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function Message({ m, owner, stamps }: { m: LiveChatMessage; owner: boolean; stamps: boolean }) {
  return (
    <div className="flex items-start px-6 py-1 text-[13px] leading-4">
      <Avatar src={m.author.avatar} name={m.author.name} size={24} className="shrink-0" />
      <div className="ml-4 min-w-0 py-1 break-words">
        {stamps && <span className="mr-2 text-[11px] text-muted">{time(m.createdAt)}</span>}
        <span className={`mr-2 font-medium ${owner ? "rounded-sm bg-[#ffd600] px-1 text-[#0f0f0f]" : "text-muted"}`}>@{m.author.handle}</span>
        <span>{m.text}</span>
      </div>
    </div>
  );
}

export default function LiveChat({ videoId, ownerId, ended, me }: Props) {
  const router = useRouter();
  const live = useSyncExternalStore(liveStore.subscribe, liveStore.get, () => null);
  const endedHere = live?.id === videoId && live.status === "ended";
  const over = ended || endedHere;
  const { messages, send } = useLiveChat(videoId, !endedHere);
  const [sort, setSort] = useState<"top" | "live">("top");
  const [menu, setMenu] = useState<"sort" | "more" | null>(null);
  const [participants, setParticipants] = useState(false);
  const [stamps, setStamps] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [channel, setChannel] = useState(me.channel);
  const [stuck, setStuck] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const menuRef = useDismiss<HTMLDivElement>(menu !== null, closeMenu);

  useLiveEvents([`live:${videoId}`], (event) => event === "replay" && router.refresh(), over);

  useLayoutEffect(() => {
    if (stuck && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, stuck, participants]);

  const people = [...new Map(messages.map((m) => [m.author.id, m.author])).values()];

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
    setStuck(true);
    const result = await send(value);
    if ("error" in result && result.error) {
      toast(result.error);
      setText(value);
    }
  };

  const addEmoji = (e: string) => {
    const el = input.current;
    const at = el?.selectionStart ?? text.length;
    const next = (text.slice(0, at) + e + text.slice(el?.selectionEnd ?? at)).slice(0, 200);
    setText(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + e.length, at + e.length);
    });
  };

  if (hidden)
    return (
      <button data-hidden="" className="h-10 w-full rounded-full border border-divider text-sm font-medium hover:bg-chip-hover" onClick={() => setHidden(false)}>
        Show chat
      </button>
    );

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
            <button className="flex h-10 items-center gap-1 rounded-lg px-2 -ml-2 text-base leading-[22px] hover:bg-chip-hover" onClick={() => setMenu(menu === "sort" ? null : "sort")}>
              {sort === "top" ? "Top chat" : "Live chat"}
              <ChevronDownIcon className="size-6" />
            </button>
            <div className="flex-1" />
            <button aria-label="More options" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setMenu(menu === "more" ? null : "more")}>
              <MoreVertIcon className="size-6" />
            </button>
            <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setHidden(true)}>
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
                <div className="text-sm leading-5">{s.title}</div>
                <div className="text-xs leading-[18px] text-muted">{s.text}</div>
              </button>
            ))}
          </MenuPanel>
        )}
        {menu === "more" && (
          <MenuPanel className="top-11 right-2 w-[220px]">
            {[
              ["Participants", () => setParticipants(true)],
              ["Toggle timestamps", () => setStamps((v) => !v)],
            ].map(([label, run]) => (
              <button
                key={label as string}
                className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover"
                onClick={() => {
                  (run as () => void)();
                  setMenu(null);
                }}
              >
                {label as string}
              </button>
            ))}
          </MenuPanel>
        )}
      </div>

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
              <div className="flex items-start px-6 py-2 text-[13px] leading-4 text-muted">
                <Icon name="info" size={20} className="mr-4 shrink-0" />
                <p className="py-0.5">
                  Welcome to live chat! Remember to guard your privacy and abide by our community guidelines.{" "}
                  <Link href="/unavailable" className="font-medium text-blue uppercase">
                    Learn more
                  </Link>
                </p>
              </div>
              {messages.map((m) => (
                <Message key={m.id} m={m} owner={m.author.id === ownerId} stamps={stamps} />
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

      <div className="relative shrink-0 border-t border-divider">
        {over ? (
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
        ) : (
          <form
            className="px-6 pt-4 pb-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {emoji && (
              <div className="absolute inset-x-0 bottom-full grid grid-cols-8 gap-1 border-t border-divider bg-bg p-3">
                {EMOJI.map((e) => (
                  <button key={e} type="button" className="grid h-8 place-items-center rounded text-xl hover:bg-chip-hover" onClick={() => addEmoji(e)}>
                    {e}
                  </button>
                ))}
              </div>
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
                className={`grid size-10 -ml-2 place-items-center rounded-full hover:bg-chip-hover ${emoji ? "text-blue" : "text-muted"}`}
                onClick={() => setEmoji((v) => !v)}
              >
                <EmojiIcon className="size-6" />
              </button>
              <div className="flex-1" />
              <span className="mr-2 text-xs text-muted tabular-nums">{text.length}/200</span>
              <button type="submit" aria-label="Send" disabled={!text.trim()} className="grid size-10 place-items-center rounded-full text-muted hover:bg-chip-hover disabled:opacity-40 disabled:hover:bg-transparent">
                <SendIcon className="size-6" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
