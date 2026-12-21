"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { toast } from "@/components/Toast";
import { setSupers } from "@/lib/actions/earn";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/supers";

type Supers = { chat: boolean; stickers: boolean; thanks: boolean };
type Sale = { kind: string; amount: number; name: string; avatar: string | null; video: { id: string; title: string } | null; at: number };

const card = "rounded-lg border border-studio-border bg-studio-card";
const KINDS: Record<string, string> = { super_chat: "Super Chat", super_sticker: "Super Sticker", super_thanks: "Super Thanks", membership: "Membership" };

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-blue" : "bg-black/30 dark:bg-white/30"}`}>
      <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

export default function SupersTab({ initial, totals, recent }: { initial: Supers; totals: { label: string; amount: number; count: number }[]; recent: Sale[] }) {
  const [supers, setLocal] = useState(initial);
  const toggle = async (key: keyof Supers, name: string) => {
    const next = { ...supers, [key]: !supers[key] };
    setLocal(next);
    const res = await setSupers(next);
    if ("error" in res) {
      setLocal(supers);
      return toast(res.error);
    }
    toast(`${name} turned ${next[key] ? "on" : "off"}`);
  };
  const rows: [keyof Supers, string, string][] = [
    ["chat", "Super Chat", "Viewers can buy a highlighted message in live chat during your live streams and Premieres."],
    ["stickers", "Super Stickers", "Viewers can buy an animated sticker that stands out in live chat."],
    ["thanks", "Super Thanks", "Viewers can buy a one-time animation on your videos and post a highlighted comment."],
  ];
  return (
    <div className="mt-6 flex max-w-[1040px] flex-col gap-6">
      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Supers</h2>
        <p className="mt-1 text-[13px] text-muted">Let viewers show their support with Super Chat, Super Stickers and Super Thanks. You get 70% of the revenue.</p>
        <ul className="mt-3 divide-y divide-studio-border border-t border-studio-border">
          {rows.map(([key, name, text]) => (
            <li key={key} className="flex items-center gap-4 py-4">
              <div className="flex-1">
                <p className="text-[15px]">{name}</p>
                <p className="text-[13px] text-muted">{text}</p>
              </div>
              <Switch on={supers[key]} label={name} onChange={() => toggle(key, name)} />
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Last 28 days</h2>
        <p className="mt-1 text-[13px] text-muted">Your estimated revenue after YouTube&apos;s share</p>
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {totals.map((t) => (
            <div key={t.label} className="rounded-lg border border-studio-border px-4 py-3">
              <p className="text-[13px] text-muted">{t.label}</p>
              <p className="mt-1 text-xl font-medium">{formatMoney(t.amount)}</p>
              <p className="text-xs text-muted">
                {t.count} purchase{t.count === 1 ? "" : "s"}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Recent supporters</h2>
        {recent.length ? (
          <ul className="mt-3 divide-y divide-studio-border border-t border-studio-border">
            {recent.map((s, i) => (
              <li key={i} className="flex items-center gap-4 py-3">
                <Avatar src={s.avatar} name={s.name} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px]">
                    {s.name} <span className="text-muted">• {KINDS[s.kind] ?? s.kind}</span>
                  </p>
                  {s.video && (
                    <Link href={`/watch?v=${s.video.id}`} className="block truncate text-[13px] text-muted hover:underline">
                      {s.video.title}
                    </Link>
                  )}
                </div>
                <span className="text-[15px] font-medium">{formatMoney(s.amount)}</span>
                <span className="w-24 text-right text-[13px] text-muted">{formatDate(s.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] text-muted">When viewers buy Supers, they show up here.</p>
        )}
      </section>
    </div>
  );
}
