"use client";

import { createContext, type ReactNode, useContext } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { openJoin } from "@/components/channel/JoinDialog";

export type ChannelEmoji = { id: string; name: string; url: string };
export type EmojiSet = { channelId: string; channel: { name: string; avatar: string | null }; list: ChannelEmoji[]; member: boolean };

export const EMOJI = "😀 😂 🤣 😊 😍 🥰 😎 🤔 😮 😢 😭 😡 👍 👎 👏 🙌 🙏 💪 👋 🤝 ❤️ 🧡 💛 💚 💙 💜 🔥 ✨ 🎉 💯 ✅ ❌ 👀 🚀 🌟 🎶 🎮 ⚽ 🍕 ☕".split(" ");

export const emojiCode = (name: string) => `:_${name}:`;

export const EmojiContext = createContext<EmojiSet | null>(null);

export function EmojiText({ text, author, member, render }: { text: string; author: string; member: boolean; render?: (part: string) => ReactNode }) {
  const set = useContext(EmojiContext);
  const allowed = set && set.list.length > 0 && (member || author === set.channelId);
  if (!allowed) return <span translate="no">{render ? render(text) : text}</span>;
  const byName = new Map(set.list.map((e) => [e.name, e]));
  const parts = text.split(/(:_[\w-]+:)/).map((part, i) => {
    const e = i % 2 ? byName.get(part.slice(2, -1)) : undefined;
    // eslint-disable-next-line @next/next/no-img-element
    if (e) return <img key={i} src={e.url} alt={part} title={part} className="inline-block size-6 align-middle" />;
    return part && <span key={i}>{render ? render(part) : part}</span>;
  });
  return <span translate="no">{parts}</span>;
}

export function EmojiPicker({ onPick, className = "" }: { onPick: (code: string) => void; className?: string }) {
  const set = useContext(EmojiContext);
  return (
    <div className={`max-h-[260px] overflow-y-auto ${className}`}>
      {set && set.list.length > 0 && (
        <div className="mb-2">
          <div className="flex items-center gap-2 px-1 pb-1 text-xs leading-[18px] font-medium text-muted">
            <Avatar src={set.channel.avatar} name={set.channel.name} size={16} />
            <span translate="no" className="truncate">{set.channel.name}</span>
          </div>
          <div className="relative">
            <div className={`grid grid-cols-8 gap-1 ${set.member ? "" : "pointer-events-none opacity-40"}`}>
              {set.list.map((e) => (
                <button key={e.id} type="button" aria-label={emojiCode(e.name)} title={emojiCode(e.name)} className="grid h-8 place-items-center rounded hover:bg-chip-hover" onClick={() => onPick(emojiCode(e.name))}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.url} alt="" className="size-6" />
                </button>
              ))}
            </div>
            {!set.member && (
              <button
                type="button"
                className="absolute inset-0 m-auto flex h-8 w-fit items-center gap-1.5 rounded-full bg-menu px-3 text-xs font-medium shadow-[0_1px_4px_rgba(0,0,0,0.3)]"
                onClick={() => openJoin(set.channelId)}
              >
                <Icon name="lock" size={16} />
                Join to unlock
              </button>
            )}
          </div>
        </div>
      )}
      <div className="grid grid-cols-8 gap-1">
        {EMOJI.map((e) => (
          <button key={e} type="button" className="grid h-8 place-items-center rounded text-xl hover:bg-chip-hover" onClick={() => onPick(e)}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
