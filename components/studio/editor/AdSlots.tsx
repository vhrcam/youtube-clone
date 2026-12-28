"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { breakHints, saveVideoAds } from "@/lib/actions/monetization";
import type { VideoAds } from "@/lib/adTypes";
import { secondary } from "../styles";
import ClockInput from "./ClockInput";
import { Actions, Panel, Slot, useEditor } from "./context";
import { WarningIcon } from "./icons";
import { Flag, Lane } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

type Slot = { id: string; at: number };
type Slots = { auto: boolean; slots: number[]; manual: Slot[] };

const NEAR = 0.75;

export default function AdSlots({ ads, onClose, onSaved }: { ads: VideoAds; onClose: () => void; onSaved: () => void }) {
  const { video, player, scale, seek } = useEditor();
  const last = video.duration - 1;
  const { value, change, steps } = useHistory<Slots>({ auto: ads.auto, slots: ads.slots, manual: ads.manual.map((at) => ({ id: `saved${at}`, at })) });
  const [open, setOpen] = useState<string | null>(null);
  const [hints, setHints] = useState<Awaited<ReturnType<typeof breakHints>> | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    breakHints(video.id).then(setHints, () => {});
  }, [video.id]);

  const { auto, slots, manual } = value;
  const next: VideoAds = { ...ads, auto, slots, manual: manual.map((m) => m.at) };
  const rows = [...slots.map((at) => ({ id: `auto${at}`, at, own: false })), ...manual.map((m) => ({ ...m, own: true }))].sort((a, b) => a.at - b.at);
  const pauses = hints?.pauses ?? [];
  const interruptive = (at: number) => pauses.length > 0 && !pauses.some(([a, b]) => at >= a - NEAR && at <= b + NEAR);
  const settle = (at: number) => {
    const quiet = pauses.map(([a, b]) => (a + b) / 2).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    return Math.min(last, Math.max(1, quiet !== undefined && Math.abs(quiet - at) * scale < 6 ? quiet : at));
  };

  const pick = (id: string, at: number) => {
    setOpen(id);
    seek(at);
  };
  const move = (id: string, at: number, tag: string | null = null) => {
    change((v) => ({ ...v, manual: v.manual.map((m) => (m.id === id ? { id, at } : m)) }), tag);
    seek(at);
  };
  const add = () => {
    const slot = { id: crypto.randomUUID(), at: Math.min(last, Math.max(1, player.current!.currentTime)) };
    change((v) => ({ ...v, manual: [...v.manual, slot] }));
    setOpen(slot.id);
  };
  const remove = (id: string, at: number) =>
    change((v) => {
      const left = v.slots.filter((s) => `auto${s}` !== id || s !== at);
      return { auto: v.auto && left.length > 0, slots: left, manual: v.manual.filter((m) => m.id !== id) };
    });
  const save = async () => {
    setSaving(true);
    const { error } = await saveVideoAds(video.id, next).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    if (error) return toast(error);
    toast("Ad slots saved");
    onSaved();
  };

  return (
    <>
      <Actions ready={JSON.stringify(next) !== JSON.stringify(ads)} saving={saving} back="Back" onBack={onClose} onSave={save} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Panel
        top={
          <button type="button" onClick={add} className={secondary}>
            <Icon name="add" />
            Insert ad slot
          </button>
        }
        bottom={
          <label className="flex cursor-pointer items-start gap-4 border-t border-studio-border px-6 py-4">
            <input
              type="checkbox"
              checked={auto}
              disabled={!hints}
              onChange={(e) => change((v) => ({ ...v, auto: e.target.checked, slots: e.target.checked ? hints!.at : [] }))}
              className="size-5 shrink-0 accent-text"
            />
            <span>
              <span className="block font-medium">Automatic ad slots</span>
              <span className="mt-1 block text-muted">YouTube finds natural breaks in your video and adds ad slots there. You can still add your own.</span>
            </span>
          </label>
        }
      >
        {rows.map(({ id, at, own }) => (
          <div key={id} className={`flex h-10 items-center border-l-4 pr-4 pl-6 ${open === id ? "border-text bg-hover" : "border-transparent hover:bg-hover"}`}>
            <button type="button" onClick={() => pick(id, at)} className="h-full flex-1 text-left">
              Ad slot ({own ? "Manual" : "Automatic"})
            </button>
            {own && interruptive(at) && (
              <span className="mr-3 flex items-center gap-1.5 text-xs text-muted">
                Interruptive
                <WarningIcon size={18} className="text-[#ff4e45]" />
              </span>
            )}
            <ClockInput label="Ad slot time" value={at} min={1} max={last} disabled={!own} onChange={(t) => move(id, t)} />
            <button type="button" aria-label="Delete ad slot" onClick={() => remove(id, at)} className="ml-2 grid size-10 place-items-center rounded-full hover:bg-hover">
              <Icon name="trash" />
            </button>
          </div>
        ))}
      </Panel>
      <Slot name="lanes">
        <Lane icon={<Icon name="purchases" />} active>
          {rows.map(({ id, at, own }) => (
            <Flag
              key={id}
              label={`Ad slot (${own ? "Manual" : "Automatic"})`}
              at={at}
              max={last}
              selected={open === id}
              bad={own && interruptive(at)}
              onPick={() => pick(id, at)}
              onChange={own ? (t, tag) => move(id, settle(t), tag) : undefined}
            />
          ))}
        </Lane>
      </Slot>
    </>
  );
}
