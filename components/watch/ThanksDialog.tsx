"use client";

import { useState } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { thanksColor } from "@/components/comments/SuperThanksChip";
import { openCheckout } from "@/components/purchase/Checkout";
import { toast } from "@/components/Toast";
import { buySuperThanks } from "@/lib/actions/comments";
import { formatMoney, SUPER_THANKS } from "@/lib/supers";
import Modal, { CloseButton } from "./Modal";
import ThanksBurst from "./ThanksBurst";

export type ThanksProp = { channel: string; me: { name: string; avatar: string | null }; hasChannel: boolean };

export default function ThanksDialog({ videoId, thanks, onClose }: { videoId: string; thanks: ThanksProp; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = SUPER_THANKS[index];
  const color = thanksColor(amount);

  const buy = async () => {
    setBusy(true);
    if (!thanks.hasChannel && !(await openCreateChannel())) return setBusy(false);
    const paid = await openCheckout({ title: "Super Thanks", detail: thanks.channel, price: amount });
    if (!paid) return setBusy(false);
    const res = await buySuperThanks(videoId, amount, text);
    if ("item" in res && res.item) {
      window.dispatchEvent(new CustomEvent("yt:super-thanks", { detail: { videoId, item: res.item } }));
      onClose();
      return;
    }
    setBusy(false);
    toast("error" in res && res.error ? res.error : "Something went wrong. Try again later.");
  };

  return (
    <Modal label="Super Thanks" onClose={onClose} className="w-[400px] overflow-hidden">
      <div className="relative h-[168px] transition-colors duration-300" style={{ background: color.bg }}>
        <ThanksBurst key={amount} amount={amount} loop />
      </div>
      <CloseButton onClick={onClose} />
      <div className="px-6 pt-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-bold">Super Thanks</h2>
          <span className="text-xl font-bold tabular-nums">{formatMoney(amount)}</span>
        </div>
        <p className="mt-1 text-sm leading-5 text-muted">Show your support for {thanks.channel} with a highlighted comment. Each amount has its own animation.</p>
        <input
          type="range"
          aria-label="Amount"
          min={0}
          max={SUPER_THANKS.length - 1}
          step={1}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
          className="mt-5 w-full"
          style={{ accentColor: color.bg }}
        />
        <div className="mt-1 flex justify-between text-xs leading-[18px] text-muted tabular-nums">
          {SUPER_THANKS.map((p, i) => (
            <button key={p} className={i === index ? "font-medium text-text" : ""} onClick={() => setIndex(i)}>
              {formatMoney(p)}
            </button>
          ))}
        </div>
        <div className="mt-5 flex gap-3">
          <Avatar src={thanks.me.avatar} name={thanks.me.name} size={24} />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={10000}
            rows={2}
            placeholder="Add a comment (optional)"
            className="min-w-0 flex-1 resize-none border-b border-divider bg-transparent pb-1 text-sm leading-5 outline-none placeholder:text-muted focus:border-text"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
        <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
          Cancel
        </button>
        <button
          disabled={busy}
          onClick={buy}
          className="h-9 rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] disabled:opacity-60 dark:bg-[#3ea6ff] dark:text-[#0f0f0f] dark:hover:bg-[#65b8ff]"
        >
          Buy and send
        </button>
      </div>
    </Modal>
  );
}
