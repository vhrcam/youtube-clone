"use client";

import { useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { addEmoji, deleteEmoji, deleteLevel, resetBadge, saveLevel, setMembershipsOn, setMilestones, setRecognition, uploadBadge } from "@/lib/actions/earn";
import { formatDate } from "@/lib/format";
import { formatMoney, LEVEL_PRICES } from "@/lib/supers";

type Level = { id: string; name: string; price: number; perks: string[]; members: number };
type Badge = { months: number; label: string; url: string; custom: boolean };
type Member = { name: string; handle: string | null; avatar: string | null; level: string; label: string; since: number; renewsAt: number; renews: boolean };

const card = "rounded-lg border border-studio-border bg-studio-card";
const flat = "flex h-9 items-center rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent";

const done = (res: { error?: string } | { ok: true }, ok?: string) => {
  if ("error" in res && res.error) toast(res.error);
  else if (ok) toast(ok);
};

function LevelDialog({ level, onClose }: { level: Partial<Level>; onClose: () => void }) {
  const [name, setName] = useState(level.name ?? "");
  const [price, setPrice] = useState(level.price ?? 499);
  const [perks, setPerks] = useState((level.perks ?? []).join("\n"));
  const [busy, setBusy] = useState(false);
  const field = "mt-1 w-full rounded-sm border border-studio-border bg-transparent px-3 py-2 text-[15px] outline-none focus:border-blue";
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={onClose}>
      <div role="dialog" aria-label={level.id ? "Edit level" : "Add level"} className="w-[520px] max-w-full rounded-lg bg-studio-card p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-medium">{level.id ? "Edit level" : "Add level"}</h2>
        <label className="mt-5 block text-[13px] text-muted">
          Level name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className={field} />
        </label>
        <label className="mt-4 block text-[13px] text-muted">
          Price per month
          <select value={price} onChange={(e) => setPrice(Number(e.target.value))} className={field}>
            {LEVEL_PRICES.map((p) => (
              <option key={p} value={p} className="bg-studio-card">
                {formatMoney(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-[13px] text-muted">
          Perks (one per line, up to 5)
          <textarea value={perks} onChange={(e) => setPerks(e.target.value)} rows={4} className={`${field} resize-none`} placeholder="Members-only posts" />
        </label>
        <p className="mt-2 text-xs text-muted">Loyalty badges and custom emoji are included in every level.</p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className={flat}>
            Cancel
          </button>
          <button
            disabled={busy || !name.trim()}
            onClick={async () => {
              setBusy(true);
              const res = await saveLevel({ id: level.id, name, price, perks: perks.split("\n") });
              setBusy(false);
              done(res, level.id ? "Level saved" : "Level added");
              if ("ok" in res) onClose();
            }}
            className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function Upload({ label, onFile }: { label: string; onFile: (form: FormData) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button onClick={() => input.current?.click()} className={flat}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const form = new FormData();
          form.set("file", file);
          await onFile(form);
        }}
      />
    </>
  );
}

export default function MembershipsTab({
  on,
  recognition,
  milestones,
  levels,
  badges,
  emoji,
  members,
  monthly,
}: {
  on: boolean;
  recognition: boolean;
  milestones: boolean;
  levels: Level[];
  badges: Badge[];
  emoji: { id: string; name: string; url: string }[];
  members: Member[];
  monthly: number;
}) {
  const [editing, setEditing] = useState<Partial<Level> | null>(null);
  const [emojiName, setEmojiName] = useState("");
  return (
    <div className="mt-6 flex max-w-[1040px] flex-col gap-6">
      <section className={`${card} flex flex-wrap items-center gap-6 px-6 py-5`}>
        <div className="min-w-[240px] flex-1">
          <h2 className="text-xl font-medium">Channel memberships</h2>
          <p className="mt-1 text-[13px] text-muted">{on ? "Viewers can join your channel from your channel page and watch pages." : "Turn memberships on so viewers see a Join button."}</p>
        </div>
        <div className="text-center">
          <p className="text-xl font-medium">{members.length}</p>
          <p className="text-[13px] text-muted">Active members</p>
        </div>
        <div className="text-center">
          <p className="text-xl font-medium">{formatMoney(monthly)}</p>
          <p className="text-[13px] text-muted">Est. monthly revenue</p>
        </div>
        <button
          role="switch"
          aria-checked={on}
          aria-label="Channel memberships"
          onClick={async () => done(await setMembershipsOn(!on), on ? "Memberships turned off" : "Memberships turned on")}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-blue" : "bg-black/30 dark:bg-white/30"}`}
        >
          <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
        </button>
      </section>

      <section className={`${card} px-6 py-5`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-medium">Levels and perks</h2>
            <p className="mt-1 text-[13px] text-muted">Members get the perks of their level and every level below it.</p>
          </div>
          <button onClick={() => setEditing({})} disabled={levels.length >= 6} className={flat}>
            Add level
          </button>
        </div>
        <ul className="mt-3 divide-y divide-studio-border border-t border-studio-border">
          {levels.map((l) => (
            <li key={l.id} className="flex flex-wrap items-start gap-4 py-4">
              <div className="min-w-[220px] flex-1">
                <p className="text-[15px] font-medium">
                  {l.name} <span className="font-normal text-muted">• {formatMoney(l.price)}/month</span>
                </p>
                <p className="mt-1 text-[13px] text-muted">{l.perks.length ? l.perks.join(" • ") : "Loyalty badges and custom emoji"}</p>
              </div>
              <span className="text-[13px] text-muted">
                {l.members} member{l.members === 1 ? "" : "s"}
              </span>
              <div className="flex">
                <button onClick={() => setEditing(l)} aria-label={`Edit ${l.name}`} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="edit" size={20} />
                </button>
                <button onClick={async () => done(await deleteLevel(l.id), "Level deleted")} aria-label={`Delete ${l.name}`} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="trash" size={20} />
                </button>
              </div>
            </li>
          ))}
          {!levels.length && <li className="py-4 text-[13px] text-muted">Add your first level to start offering memberships.</li>}
        </ul>
      </section>

      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Loyalty badges</h2>
        <p className="mt-1 text-[13px] text-muted">Badges show next to members&apos; names in comments and live chat. Upload your own or use the default badge for each length.</p>
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
          {badges.map((b) => (
            <li key={b.months} className="flex flex-col items-center gap-2 rounded-lg border border-studio-border px-3 py-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.url} alt="" className="size-8" />
              <p className="text-[13px]">{b.label}</p>
              <div className="flex">
                <Upload label={b.custom ? "Change" : "Upload"} onFile={async (form) => done(await uploadBadge(b.months, form), "Badge updated")} />
                {b.custom && (
                  <button onClick={async () => done(await resetBadge(b.months), "Badge reset")} className={flat}>
                    Reset
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Custom emoji</h2>
        <p className="mt-1 text-[13px] text-muted">Members can use these in comments and live chat by typing :_name:.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            value={emojiName}
            onChange={(e) => setEmojiName(e.target.value.replace(/[^\w]/g, "").slice(0, 24))}
            placeholder="Emoji name"
            className="h-9 w-48 rounded-sm border border-studio-border bg-transparent px-3 text-[15px] outline-none focus:border-blue"
          />
          <Upload
            label="Upload emoji"
            onFile={async (form) => {
              form.set("name", emojiName);
              const res = await addEmoji(form);
              done(res, `Added :_${emojiName}:`);
              if ("ok" in res) setEmojiName("");
            }}
          />
        </div>
        <ul className="mt-4 flex flex-wrap gap-3">
          {emoji.map((e) => (
            <li key={e.id} className="group relative flex w-24 flex-col items-center gap-1 rounded-lg border border-studio-border px-2 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.url} alt={`:_${e.name}:`} className="size-10" />
              <span className="max-w-full truncate text-xs text-muted">:_{e.name}:</span>
              <button
                onClick={async () => done(await deleteEmoji(e.id), "Emoji deleted")}
                aria-label={`Delete :_${e.name}:`}
                className="absolute top-1 right-1 hidden size-6 items-center justify-center rounded-full bg-studio-card group-hover:flex hover:bg-hover"
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
          {!emoji.length && <li className="text-[13px] text-muted">No custom emoji yet.</li>}
        </ul>
      </section>

      <section className={`${card} flex items-center gap-6 px-6 py-5`}>
        <div className="flex-1">
          <h2 className="text-xl font-medium">Member recognition shelf</h2>
          <p className="mt-1 text-[13px] text-muted">Show a rotating set of your members&apos; pictures on your channel&apos;s Home tab once you have 8 or more members.</p>
        </div>
        <button
          role="switch"
          aria-checked={recognition}
          aria-label="Member recognition shelf"
          onClick={async () => done(await setRecognition(!recognition), recognition ? "Recognition shelf turned off" : "Recognition shelf turned on")}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${recognition ? "bg-blue" : "bg-black/30 dark:bg-white/30"}`}
        >
          <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${recognition ? "left-[18px]" : "left-0.5"}`} />
        </button>
      </section>

      <section className={`${card} flex items-center gap-6 px-6 py-5`}>
        <div className="flex-1">
          <h2 className="text-xl font-medium">Member Milestone Chats</h2>
          <p className="mt-1 text-[13px] text-muted">From their second month, members can send one highlighted chat a month during your live streams and Premieres to celebrate how long they&apos;ve been a member.</p>
        </div>
        <button
          role="switch"
          aria-checked={milestones}
          aria-label="Member Milestone Chats"
          onClick={async () => done(await setMilestones(!milestones), milestones ? "Milestone Chats turned off" : "Milestone Chats turned on")}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${milestones ? "bg-blue" : "bg-black/30 dark:bg-white/30"}`}
        >
          <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${milestones ? "left-[18px]" : "left-0.5"}`} />
        </button>
      </section>

      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Your members</h2>
        {members.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="text-muted">
                <tr className="border-b border-studio-border">
                  <th className="py-2 font-normal">Member</th>
                  <th className="py-2 font-normal">Level</th>
                  <th className="py-2 font-normal">Member for</th>
                  <th className="py-2 font-normal">Joined</th>
                  <th className="py-2 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={`${m.handle}${m.since}`} className="border-b border-studio-border last:border-0">
                    <td className="py-2.5">
                      <span className="flex items-center gap-3">
                        <Avatar src={m.avatar} name={m.name} size={32} />
                        <span className="text-[15px]">{m.name}</span>
                      </span>
                    </td>
                    <td>{m.level}</td>
                    <td>{m.label}</td>
                    <td>{formatDate(m.since)}</td>
                    <td className="text-muted">{m.renews ? `Renews ${formatDate(m.renewsAt)}` : `Ends ${formatDate(m.renewsAt)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-muted">No members yet.</p>
        )}
      </section>
      {editing && <LevelDialog level={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
