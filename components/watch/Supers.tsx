"use client";

import { type ReactNode, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import type { LiveChatMessage } from "@/components/live/useLiveViewer";
import { openCheckout } from "@/components/purchase/Checkout";
import { formatMoney, isNewMember, pinnedAs, SUPER_CHAT_TIERS, superTier } from "@/lib/supers";
import { EmojiText } from "./emoji";
import { GiftIcon } from "./icons";
import { STICKERS, stickerById } from "./stickers";

export function MemberBadge({ badge }: { badge?: LiveChatMessage["badge"] }) {
  if (!badge) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={badge.url} alt={badge.label} title={badge.label} className="inline-block size-4 shrink-0 align-[-3px]" />;
}

export const milestoneLabel = (months: number) => `Member for ${months} ${months === 1 ? "month" : "months"}`;

const GIFTS = [5, 10, 20];

const pinLabel = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `${minutes} minutes` : minutes === 60 ? "1 hour" : `${minutes / 60} hours`;
};

export function PaidMessage({ m, stamp }: { m: LiveChatMessage; stamp?: ReactNode }) {
  const name = (
    <>
      {stamp}
      <span translate="no" className="truncate">@{m.author.handle}</span>
      <MemberBadge badge={m.badge} />
    </>
  );
  if (m.kind === "member" && m.milestone) {
    return (
      <div className="overflow-hidden rounded text-white">
        <div className="flex items-center gap-4 bg-[#0a8043] px-4 py-2">
          <Avatar src={m.author.avatar} name={m.author.name} size={40} />
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[13px] leading-4 font-medium text-white/70" translate="no">{name}</div>
            <div className="text-sm leading-5 font-bold">{milestoneLabel(m.milestone.months)}</div>
          </div>
        </div>
        {m.text && (
          <div translate="no" className="bg-[#0f9d58] px-4 py-2 text-sm leading-5 break-words">
            <EmojiText text={m.text} author={m.author.id} member={Boolean(m.badge)} />
          </div>
        )}
      </div>
    );
  }
  if (m.kind === "member" && m.gift) {
    return (
      <div className="flex items-center gap-4 rounded bg-[#0f9d58] px-4 py-2 text-white">
        <Avatar src={m.author.avatar} name={m.author.name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[13px] leading-4 font-medium text-white/70" translate="no">{name}</div>
          <div translate="no" className="text-sm leading-5 font-bold break-words">{m.text}</div>
        </div>
        <GiftIcon className="size-12 shrink-0" />
      </div>
    );
  }
  if (m.kind === "member") {
    return (
      <div className="flex items-center gap-4 rounded bg-[#0f9d58] px-4 py-2 text-white">
        <Avatar src={m.author.avatar} name={m.author.name} size={40} />
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[13px] leading-4 font-medium text-white/70" translate="no">{name}</div>
          <div translate="no" className="text-sm leading-5 break-words">
            <EmojiText text={m.text} author={m.author.id} member={Boolean(m.badge)} />
          </div>
        </div>
      </div>
    );
  }
  const tier = superTier(m.amount ?? 0);
  if (m.kind === "super_sticker") {
    const sticker = stickerById(m.sticker);
    return (
      <div className="flex items-center gap-4 rounded px-4 py-2" style={{ background: tier.body, color: tier.text }}>
        <Avatar src={m.author.avatar} name={m.author.name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-[13px] leading-4 font-medium" style={{ color: tier.name }}>
            {name}
          </div>
          <div className="text-sm leading-5 font-bold">{formatMoney(m.amount ?? 0)}</div>
        </div>
        {sticker && (
          <span role="img" aria-label={sticker.label} className="text-[44px] leading-[56px]">
            {sticker.emoji}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded" style={{ color: tier.text }}>
      <div className="flex items-center gap-4 px-4 py-2" style={{ background: tier.header }}>
        <Avatar src={m.author.avatar} name={m.author.name} size={40} />
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[13px] leading-4 font-medium" style={{ color: tier.name }}>
            {name}
          </div>
          <div className="text-sm leading-5 font-bold">{formatMoney(m.amount ?? 0)}</div>
        </div>
      </div>
      {m.text && (
        <div translate="no" className="px-4 py-2 text-sm leading-5 break-words" style={{ background: tier.body }}>
          <EmojiText text={m.text} author={m.author.id} member={Boolean(m.badge)} />
        </div>
      )}
    </div>
  );
}

export function Tickers({ items, now }: { items: LiveChatMessage[]; now: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const live = items.filter((m) => m.createdAt + pinnedAs(m).pin > now).reverse();
  const shown = live.find((m) => m.id === open);
  if (!live.length) return null;
  return (
    <div className="relative z-10 shrink-0 border-b border-divider">
      <div className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
        {live.map((m) => {
          const tier = pinnedAs(m);
          const joined = isNewMember(m);
          const left = Math.max(0, Math.min(1, (m.createdAt + tier.pin - now) / tier.pin)) * 100;
          return (
            <button
              key={m.id}
              aria-label={joined ? `New member @${m.author.handle}` : `${formatMoney(m.amount ?? 0)} Super Chat from @${m.author.handle}`}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-full pr-3 pl-1 text-[13px] leading-4 font-medium"
              style={{ background: `linear-gradient(90deg, ${tier.body} ${left}%, ${tier.header} ${left}%)`, color: tier.text }}
              onClick={() => setOpen(open === m.id ? null : m.id)}
            >
              <Avatar src={m.author.avatar} name={m.author.name} size={24} />
              {joined ? "Member" : formatMoney(m.amount ?? 0)}
            </button>
          );
        })}
      </div>
      {shown && (
        <div className="absolute inset-x-0 top-full bg-bg px-4 pt-2 pb-3 shadow-[0_4px_8px_rgba(0,0,0,0.15)]">
          <PaidMessage m={shown} />
          <button aria-label="Close" className="absolute top-3 right-5 grid size-8 place-items-center rounded-full" style={{ color: pinnedAs(shown).text }} onClick={() => setOpen(null)}>
            <Icon name="close" size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

type Paid = { amount: number; sticker?: string };

export function SuperPanel({
  channelName,
  me,
  supers,
  gift,
  onClose,
  onSend,
  onGift,
}: {
  channelName: string;
  me: { name: string; handle: string; avatar: string | null };
  supers: { chat: boolean; stickers: boolean };
  gift: { price: number; level: string } | null;
  onClose: () => void;
  onSend: (text: string, paid: Paid) => Promise<boolean>;
  onGift: (count: number) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<"chat" | "stickers" | "gifts">(supers.chat ? "chat" : supers.stickers ? "stickers" : "gifts");
  const [count, setCount] = useState(GIFTS[0]);
  const [index, setIndex] = useState(2);
  const [text, setText] = useState("");
  const [sticker, setSticker] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const picked = stickerById(sticker ?? undefined);
  const amount = tab === "chat" ? SUPER_CHAT_TIERS[index].min : (picked?.price ?? 0);
  const tier = superTier(amount || 100);
  const message = text.slice(0, tier.chars);

  const buy = async () => {
    if (tab === "stickers" && !picked) return;
    setBusy(true);
    if (tab === "gifts" && gift) {
      const paid = await openCheckout({ title: "Gift memberships", detail: `${count} ${channelName} memberships`, price: count * gift.price });
      if (paid && (await onGift(count))) return onClose();
      return setBusy(false);
    }
    const paid = await openCheckout({ title: tab === "chat" ? "Super Chat" : "Super Sticker", detail: channelName, price: amount });
    if (paid && (await onSend(tab === "chat" ? message.trim() : "", tab === "chat" ? { amount } : { amount, sticker: picked!.id }))) return onClose();
    setBusy(false);
  };

  const tabClass = (on: boolean) => `h-12 px-3 text-sm font-medium ${on ? "border-b-2 border-text" : "text-muted hover:text-text"}`;

  return (
    <div className="flex flex-col">
      <div className="flex h-12 items-center border-b border-divider pr-1 pl-3">
        {supers.chat && (
          <button className={tabClass(tab === "chat")} onClick={() => setTab("chat")}>
            Super Chat
          </button>
        )}
        {supers.stickers && (
          <button className={tabClass(tab === "stickers")} onClick={() => setTab("stickers")}>
            Super Stickers
          </button>
        )}
        {gift && (
          <button className={tabClass(tab === "gifts")} onClick={() => setTab("gifts")}>
            Gift memberships
          </button>
        )}
        <div className="flex-1" />
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {tab === "gifts" && gift ? (
        <div className="px-4 pt-3">
          <p className="text-sm leading-5 text-muted">
            Gift {channelName} memberships to viewers in this chat. Each person gets 1 month of {gift.level} perks.
          </p>
          <div className="mt-3 space-y-2">
            {GIFTS.map((n) => (
              <label key={n} className={`flex h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm ${count === n ? "border-blue" : "border-divider"}`}>
                <input type="radio" name="gift-count" checked={count === n} onChange={() => setCount(n)} className="size-[18px] accent-blue" />
                <GiftIcon className="size-5 text-[#0f9d58]" />
                <span className="flex-1 font-medium">{n} gifts</span>
                <span className="text-muted tabular-nums">{formatMoney(n * gift.price)}</span>
              </label>
            ))}
          </div>
        </div>
      ) : tab === "chat" ? (
        <div className="px-4 pt-3">
          <div className="overflow-hidden rounded" style={{ color: tier.text }}>
            <div className="flex items-center gap-4 px-4 py-2 transition-colors" style={{ background: tier.header }}>
              <Avatar src={me.avatar} name={me.name} size={40} />
              <div className="min-w-0">
                <div translate="no" className="truncate text-[13px] leading-4 font-medium" style={{ color: tier.name }}>
                  @{me.handle}
                </div>
                <div className="text-sm leading-5 font-bold tabular-nums">{formatMoney(amount)}</div>
              </div>
            </div>
            <div className="px-4 py-2 transition-colors" style={{ background: tier.body }}>
              <input
                aria-label="Super Chat message"
                value={message}
                maxLength={tier.chars}
                disabled={!tier.chars}
                placeholder={tier.chars ? "Chat..." : "Send $2.00 or more to add a message"}
                onChange={(e) => setText(e.target.value)}
                className="w-full bg-transparent text-sm leading-5 outline-none placeholder:text-current placeholder:opacity-60"
              />
              {tier.chars > 0 && (
                <div className="text-right text-xs leading-4 tabular-nums opacity-70">
                  {message.length}/{tier.chars}
                </div>
              )}
            </div>
          </div>
          <input
            type="range"
            aria-label="Amount"
            min={0}
            max={SUPER_CHAT_TIERS.length - 1}
            step={1}
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
            className="mt-4 w-full"
            style={{ accentColor: tier.body }}
          />
          <p className="mt-1 text-xs leading-[18px] text-muted">
            {tier.pin ? `Pinned at the top of chat for ${pinLabel(tier.pin)}` : "Highlighted in chat"}
            {" • "}
            {tier.chars ? `Up to ${tier.chars} characters` : "No message"}
          </p>
        </div>
      ) : (
        <div className="grid max-h-[232px] grid-cols-4 gap-1 overflow-y-auto px-3 pt-3">
          {STICKERS.map((s) => (
            <button
              key={s.id}
              aria-label={`${s.label}, ${formatMoney(s.price)}`}
              aria-pressed={sticker === s.id}
              className={`flex flex-col items-center rounded-lg py-1.5 hover:bg-chip ${sticker === s.id ? "bg-chip-hover" : ""}`}
              onClick={() => setSticker(s.id)}
            >
              <span className="text-[36px] leading-[48px]">{s.emoji}</span>
              <span className="text-xs leading-4 text-muted">{formatMoney(s.price)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-end gap-3 px-4 py-3">
        {tab === "stickers" && picked && <span className="text-sm font-medium tabular-nums">{formatMoney(picked.price)}</span>}
        <button
          disabled={busy || (tab === "stickers" && !picked)}
          onClick={buy}
          className="h-9 rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] disabled:opacity-50 dark:bg-[#3ea6ff] dark:text-[#0f0f0f] dark:hover:bg-[#65b8ff]"
        >
          {tab === "gifts" ? "Buy" : "Buy and send"}
        </button>
      </div>
    </div>
  );
}

export function MilestonePanel({ months, me, onClose, onSend }: { months: number; me: { name: string; handle: string; avatar: string | null }; onClose: () => void; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col">
      <div className="flex h-12 items-center border-b border-divider pr-1 pl-4">
        <span className="text-sm font-medium">Member Milestone Chat</span>
        <div className="flex-1" />
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="px-4 pt-3">
        <div className="overflow-hidden rounded text-white">
          <div className="flex items-center gap-4 bg-[#0a8043] px-4 py-2">
            <Avatar src={me.avatar} name={me.name} size={40} />
            <div className="min-w-0">
              <div translate="no" className="truncate text-[13px] leading-4 font-medium text-white/70">@{me.handle}</div>
              <div className="text-sm leading-5 font-bold">{milestoneLabel(months)}</div>
            </div>
          </div>
          <div className="bg-[#0f9d58] px-4 py-2">
            <input
              aria-label="Milestone message"
              value={text}
              maxLength={200}
              placeholder="Say something (optional)"
              onChange={(e) => setText(e.target.value)}
              className="w-full bg-transparent text-sm leading-5 outline-none placeholder:text-white/70"
            />
          </div>
        </div>
        <p className="mt-2 text-xs leading-[18px] text-muted">Celebrate your membership with one highlighted message each month.</p>
      </div>
      <div className="flex justify-end px-4 py-3">
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            if (await onSend(text.trim())) onClose();
            else setBusy(false);
          }}
          className="h-9 rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] disabled:opacity-50 dark:bg-[#3ea6ff] dark:text-[#0f0f0f] dark:hover:bg-[#65b8ff]"
        >
          Send
        </button>
      </div>
    </div>
  );
}
