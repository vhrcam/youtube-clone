"use client";

import { useRef, useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, PopMenu } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { addEmoji, deleteEmoji, deleteLevel, resetBadge, saveLevel, setMembershipsOn, setMilestones, setRecognition, uploadBadge } from "@/lib/actions/earn";
import { formatAgo, formatDate } from "@/lib/format";
import { formatMoney, LEVEL_PRICES } from "@/lib/supers";
import { Box, Check } from "./DetailsForm";
import Select from "./Select";
import StudioDialog from "./StudioDialog";
import { card, input, primary, secondary } from "./styles";
import Switch from "./Switch";

type Level = { id: string; name: string; price: number; perks: string[]; members: number };
type Badge = { months: number; label: string; url: string; custom: boolean };
type Member = { name: string; handle: string | null; avatar: string | null; level: string; label: string; changedAt: number; renewsAt: number; renews: boolean };

const done = (res: { error?: string } | { ok: true }, ok?: string) => {
  if ("error" in res && res.error) toast(res.error);
  else if (ok) toast(ok);
};

const status = (m: Member) => `${m.renews ? "Renews" : "Ends"} ${formatDate(m.renewsAt)}`;

function download(members: Member[]) {
  const rows = [["Member", "Level", "Total duration as a member", "Last update", "Status"], ...members.map((m) => [m.name.replace(/^[=+\-@]/, "'$&"), m.level, m.label, formatDate(m.changedAt), status(m)])];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
  link.download = "Members.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

function Sure({ title, action, ready = true, onConfirm, onClose, children }: { title: string; action: string; ready?: boolean; onConfirm: () => Promise<void>; onClose: () => void; children: React.ReactNode }) {
  const [busy, start] = useTransition();
  return (
    <StudioDialog
      title={title}
      width={480}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!ready || busy}
            onClick={() =>
              start(async () => {
                await onConfirm();
                onClose();
              })
            }
            className={primary}
          >
            {action}
          </button>
        </>
      }
    >
      <div className="text-sm">{children}</div>
    </StudioDialog>
  );
}

function TurnOff({ onClose }: { onClose: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Sure title="Disable channel memberships" action="Turn off" ready={sure} onConfirm={async () => done(await setMembershipsOn(false), "Memberships turned off")} onClose={onClose}>
      <p>If you turn off channel memberships, your levels, members, and perks will not be saved. All recurring monthly payments by members will be canceled and you will not retain your members.</p>
      <Check checked={sure} onChange={setSure} label="I understand and want to turn off memberships for all of my fans" />
    </Sure>
  );
}

function LevelDialog({ level, onClose }: { level: Partial<Level>; onClose: () => void }) {
  const [name, setName] = useState(level.name ?? "");
  const [price, setPrice] = useState(level.price ?? 499);
  const [perks, setPerks] = useState((level.perks ?? []).join("\n"));
  const [busy, setBusy] = useState(false);
  const field = "mt-1 w-full bg-transparent text-base outline-none placeholder:text-muted";
  return (
    <StudioDialog
      title={level.id ? "Edit level" : "Add level"}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={async () => {
              setBusy(true);
              const res = await saveLevel({ id: level.id, name, price, perks: perks.split("\n") });
              setBusy(false);
              done(res, level.id ? "Level saved" : "Level added");
              if ("ok" in res) onClose();
            }}
            className={primary}
          >
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Box label="Level name" count={name.length} max={30}>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Add a name" className={field} />
        </Box>
        <Select label="Price per month" value={price} options={LEVEL_PRICES.map((p) => [p, formatMoney(p)])} onChange={setPrice} />
        <Box label="Perks (one per line, up to 5)">
          <textarea value={perks} onChange={(e) => setPerks(e.target.value)} rows={4} placeholder="Members-only posts" className={`${field} resize-none`} />
        </Box>
      </div>
      <p className="mt-2 text-xs text-muted">Loyalty badges and custom emoji are included in every level.</p>
    </StudioDialog>
  );
}

function Upload({ label, disabled, onFile }: { label: string; disabled?: boolean; onFile: (form: FormData) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button disabled={disabled} onClick={() => input.current?.click()} className={secondary}>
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
  slots,
  members,
  monthly,
  now,
}: {
  on: boolean;
  recognition: boolean;
  milestones: boolean;
  levels: Level[];
  badges: Badge[];
  emoji: { id: string; name: string; url: string }[];
  slots: number;
  members: Member[];
  monthly: number;
  now: number;
}) {
  const [editing, setEditing] = useState<Partial<Level> | null>(null);
  const [removing, setRemoving] = useState<Level | null>(null);
  const [ending, setEnding] = useState(false);
  const [emojiName, setEmojiName] = useState("");
  const stats = [
    [members.length, "Total members"],
    [members.filter((m) => m.renews).length, "Active members"],
    [formatMoney(monthly), "Est. monthly revenue"],
  ];
  return (
    <div className="mt-6 flex max-w-[1040px] flex-col gap-6">
      <section className={`${card} flex flex-wrap items-center gap-6 px-6 py-5`}>
        <div className="min-w-[240px] flex-1">
          <h2 className="text-lg font-bold">Channel memberships</h2>
          <p className="mt-1 text-sm text-muted">{on ? "Viewers can join your channel from your channel page and watch pages." : "Let viewers join your channel through monthly payments and get members-only perks."}</p>
        </div>
        {on ? (
          <>
            {stats.map(([value, label]) => (
              <div key={label} className="text-center">
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-sm text-muted">{label}</p>
              </div>
            ))}
            <PopMenu label="More options">
              <MenuItem onClick={() => setEnding(true)}>Disable channel memberships</MenuItem>
            </PopMenu>
          </>
        ) : (
          <button onClick={async () => (levels.length ? done(await setMembershipsOn(true), "Memberships turned on") : setEditing({}))} className={primary}>
            Get started
          </button>
        )}
      </section>

      {on && (
        <>
          <section className={`${card} px-6 py-5`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">Levels and perks</h2>
                <p className="mt-1 text-sm text-muted">Members get the perks of their level and every level below it.</p>
              </div>
              <button onClick={() => setEditing({})} disabled={levels.length >= 6} className={secondary}>
                Add level
              </button>
            </div>
            <ul className="mt-3 divide-y divide-studio-border border-t border-studio-border">
              {levels.map((l) => (
                <li key={l.id} className="flex flex-wrap items-start gap-4 py-4">
                  <div className="min-w-[220px] flex-1">
                    <p className="text-base font-medium">
                      {l.name} <span className="font-normal text-muted">• {formatMoney(l.price)}/month</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">{l.perks.length ? l.perks.join(" • ") : "Loyalty badges and custom emoji"}</p>
                  </div>
                  <span className="text-sm text-muted">
                    {l.members} member{l.members === 1 ? "" : "s"}
                  </span>
                  <div className="flex">
                    <button onClick={() => setEditing(l)} aria-label={`Edit ${l.name}`} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                      <Icon name="edit" size={20} />
                    </button>
                    <button onClick={() => setRemoving(l)} aria-label={`Delete ${l.name}`} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                      <Icon name="trash" size={20} />
                    </button>
                  </div>
                </li>
              ))}
              {!levels.length && <li className="py-4 text-sm text-muted">Add your first level to start offering memberships.</li>}
            </ul>
          </section>

          <section className={`${card} px-6 py-5`}>
            <h2 className="text-lg font-bold">Loyalty badges</h2>
            <p className="mt-1 text-sm text-muted">Badges show next to members&apos; names in comments and live chat. Upload your own or use the default badge for each length.</p>
            <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
              {badges.map((b) => (
                <li key={b.months} className="flex flex-col items-center gap-2 rounded-lg border border-studio-border px-3 py-4 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.url} alt="" className="size-8" />
                  <p className="text-sm">{b.label}</p>
                  <div className="flex">
                    <Upload label={b.custom ? "Change" : "Upload"} onFile={async (form) => done(await uploadBadge(b.months, form), "Badge updated")} />
                    {b.custom && (
                      <button onClick={async () => done(await resetBadge(b.months), "Badge reset")} className={secondary}>
                        Reset
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${card} px-6 py-5`}>
            <h2 className="text-lg font-bold">Custom emoji</h2>
            <p className="mt-1 text-sm text-muted">Members can use these in comments and live chat by typing :_name:. {`${emoji.length} of ${slots}`} slots used, and you unlock more as you gain members.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                value={emojiName}
                onChange={(e) => setEmojiName(e.target.value.replace(/[^a-z\d]/gi, "").slice(0, 10))}
                placeholder="Emoji name (3–10 characters)"
                className={`${input} h-9 w-64 px-3 text-base`}
              />
              <Upload
                label="Upload emoji"
                disabled={emojiName.length < 3 || emoji.length >= slots}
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
              {!emoji.length && <li className="text-sm text-muted">No custom emoji yet.</li>}
            </ul>
          </section>

          <section className={`${card} flex items-center gap-6 px-6 py-5`}>
            <div className="flex-1">
              <h2 className="text-lg font-bold">Member recognition shelf</h2>
              <p className="mt-1 text-sm text-muted">Show a rotating set of your members&apos; pictures on your channel&apos;s Home tab once you have 8 or more members.</p>
            </div>
            <Switch on={recognition} label="Member recognition shelf" onChange={async () => done(await setRecognition(!recognition), recognition ? "Recognition shelf turned off" : "Recognition shelf turned on")} />
          </section>

          <section className={`${card} flex items-center gap-6 px-6 py-5`}>
            <div className="flex-1">
              <h2 className="text-lg font-bold">Member Milestone Chats</h2>
              <p className="mt-1 text-sm text-muted">From their second month, members can send one highlighted chat a month during your live streams and Premieres to celebrate how long they&apos;ve been a member.</p>
            </div>
            <Switch on={milestones} label="Member Milestone Chats" onChange={async () => done(await setMilestones(!milestones), milestones ? "Milestone Chats turned off" : "Milestone Chats turned on")} />
          </section>

          <section className={`${card} px-6 py-5`}>
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold">Your members</h2>
              {members.length > 0 && (
                <button onClick={() => download(members)} className={secondary}>
                  <Icon name="download" />
                  Download
                </button>
              )}
            </div>
            {members.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="text-muted">
                    <tr className="border-b border-studio-border">
                      <th className="py-2 font-normal">Member</th>
                      <th className="py-2 font-normal">Level</th>
                      <th className="py-2 font-normal">Total duration as a member</th>
                      <th className="py-2 font-normal">Last update</th>
                      <th className="py-2 font-normal">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={`${m.handle}${m.changedAt}`} className="border-b border-studio-border last:border-0">
                        <td className="py-2.5">
                          <span className="flex items-center gap-3">
                            <Avatar src={m.avatar} name={m.name} size={32} />
                            <span className="text-base">{m.name}</span>
                          </span>
                        </td>
                        <td>{m.level}</td>
                        <td>{m.label}</td>
                        <td>{formatAgo(m.changedAt, now)}</td>
                        <td className="text-muted">{status(m)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">No members yet.</p>
            )}
          </section>
        </>
      )}
      {editing && <LevelDialog level={editing} onClose={() => setEditing(null)} />}
      {removing && (
        <Sure title={`Delete ${removing.name}?`} action="Delete" onConfirm={async () => done(await deleteLevel(removing.id), "Level deleted")} onClose={() => setRemoving(null)}>
          If you remove a level, you&apos;ll delete all members at that level. They&apos;ll lose access to perks immediately, and will be refunded their last month&apos;s payment.
        </Sure>
      )}
      {ending && <TurnOff onClose={() => setEnding(false)} />}
    </div>
  );
}
