"use client";

import { useState } from "react";
import type { IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import { loadShares, saveShares } from "@/lib/actions/shares";
import type { Details } from "@/lib/actions/studio";
import { Radio } from "./DetailsForm";
import { LearnMore } from "./Hint";
import Select from "./Select";
import StudioDialog from "./StudioDialog";
import { input, primary, secondary } from "./styles";

type Level = { id: string; name: string };

export const VISIBILITY: Record<string, [IconName, string]> = {
  public: ["public", "Public"],
  unlisted: ["unlisted", "Unlisted"],
  private: ["lock", "Private"],
  members: ["community", "Members only"],
  scheduled: ["scheduled", "Scheduled"],
  removed: ["blocked", "Removed"],
  draft: ["draft", "Draft"],
};

function ShareDialog({ videoId, saved, onClose }: { videoId: string; saved: string[]; onClose: () => void }) {
  const [text, setText] = useState(saved.join(", "));
  const [tell, setTell] = useState(true);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const result = await saveShares(videoId, text.split(/[\s,]+/), tell);
    setBusy(false);
    if (result.error) return toast(result.error);
    toast(result.list?.length ? "Video shared privately" : "This video isn't shared with anyone");
    onClose();
  };
  return (
    <StudioDialog
      title="Share video privately"
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={save} className={primary}>
            Done
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">
        Invitees must sign in to their Google Account to view your private video. <LearnMore article="visibility" />
      </p>
      <label className={`${input} mt-4 block px-3 py-2`}>
        <span className="block text-xs text-muted">Invitees</span>
        <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Enter email addresses, separated by commas" className="mt-1 w-full resize-none bg-transparent text-base outline-none" />
      </label>
      <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} className="size-[18px] accent-text" />
        Notify the people you add
      </label>
    </StudioDialog>
  );
}

const two = (n: number) => String(n).padStart(2, "0");
const dayOf = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
const timeOf = (t: number) => `${two(new Date(t).getHours())}:${two(new Date(t).getMinutes())}`;

function When({ at, onChange }: { at: number; onChange: (at: number) => void }) {
  const set = (day: string, time: string) => {
    const next = new Date(`${day}T${time}`).getTime();
    if (next) onChange(next);
  };
  const field = `${input} h-11 px-3 text-base focus:border-text`;
  return (
    <>
      <div className="flex gap-3">
        <input type="date" aria-label="Date" value={dayOf(at)} onChange={(e) => set(e.target.value, timeOf(at))} className={`${field} min-w-0 flex-1`} />
        <input type="time" aria-label="Time" value={timeOf(at)} onChange={(e) => set(dayOf(at), e.target.value)} className={`${field} w-32`} />
      </div>
      <p className="mt-2 text-xs text-muted">Time zone: {Intl.DateTimeFormat("en-US", { timeZoneName: "long" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value}</p>
    </>
  );
}

export default function VisibilityPick({ videoId, value, levels, released = false, onChange }: { videoId: string; value: Details; levels: Level[] | null; released?: boolean; onChange: (d: Details) => void }) {
  const [shares, setShares] = useState<string[] | null>(null);
  const scheduled = Boolean(value.scheduledAt);
  const early = value.visibility === "members";
  const pick = (visibility: Details["visibility"]) => onChange({ ...value, visibility, scheduledAt: null, premiere: visibility === "public" ? value.premiere : false });
  const check = (label: React.ReactNode) => (
    <label className="flex cursor-pointer items-start gap-3 py-1 text-sm">
      <input type="checkbox" checked={Boolean(value.premiere)} onChange={(e) => onChange({ ...value, premiere: e.target.checked })} className="mt-px size-[18px] shrink-0 accent-text" />
      <span>{label}</span>
    </label>
  );
  const available = levels && levels.length > 1 && (
    <Select
      label="Available to"
      className="my-2"
      value={value.memberLevel ?? ""}
      options={[["", "All levels"], ...levels.slice(1).map((l) => [l.id, `${l.name} and above`] as const)]}
      onChange={(level) => onChange({ ...value, memberLevel: level || null })}
    />
  );
  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-studio-border px-4 py-3">
        <h4 className="text-base font-medium">Save or publish</h4>
        <p className="text-sm text-muted">Make your video public, unlisted, or private</p>
        <div className="mt-2">
          <Radio checked={value.visibility === "private" && !scheduled} onChange={() => pick("private")} label="Private" help="Only you and people you choose can watch your video" />
          {value.visibility === "private" && !scheduled && (
            <button type="button" onClick={() => loadShares(videoId).then(setShares)} className={`${secondary} my-1 ml-9`}>
              Share privately
            </button>
          )}
          <Radio checked={value.visibility === "unlisted"} onChange={() => pick("unlisted")} label="Unlisted" help="Anyone with the video link can watch your video" />
          {levels && <Radio checked={early && !scheduled} onChange={() => pick("members")} label="Members only" help="Only your channel members can watch your video" />}
          {early && !scheduled && <div className="ml-9">{available}</div>}
          <Radio checked={value.visibility === "public"} onChange={() => pick("public")} label="Public" help="Everyone can watch your video" />
          {value.visibility === "public" && !released && <div className="ml-9">{check("Set as instant Premiere")}</div>}
        </div>
      </section>
      {(!released || early) && (
        <section className="rounded-lg border border-studio-border px-4 py-3">
          <Radio
            checked={scheduled}
            onChange={() => onChange({ ...value, visibility: released ? "members" : "private", scheduledAt: new Date().setMinutes(0, 0, 0) + 86_400_000, premiere: false })}
            label="Schedule"
            help="Select a date to make your video public"
          />
          {scheduled && (
            <div className="mt-2 ml-9">
              {levels && !released && (
                <Select
                  label="Visibility"
                  className="my-2"
                  value={early ? "members" : "private"}
                  options={[["private", "Private to public"], ["members", "Members-only to public"]]}
                  onChange={(visibility) => onChange({ ...value, visibility, premiere: false })}
                />
              )}
              {early && available}
              <When at={value.scheduledAt!} onChange={(scheduledAt) => onChange({ ...value, scheduledAt })} />
              {early ? (
                <p className="mt-3 text-sm text-muted">Your members can watch first. Everyone can watch from this date.</p>
              ) : (
                <div className="mt-3">
                  {check(
                    <>
                      Set as Premiere
                      <span className="block text-muted">Viewers can set reminders and chat on the watch page before your video starts</span>
                    </>,
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}
      {shares && <ShareDialog videoId={videoId} saved={shares} onClose={() => setShares(null)} />}
    </div>
  );
}
