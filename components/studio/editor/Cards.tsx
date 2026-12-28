"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { saveCards } from "@/lib/actions/endscreens";
import type { EditorData } from "@/lib/editorData";
import { type CardKind, type InfoCard, MAX_CARDS, type Target } from "@/lib/endscreenLayout";
import { useEditorOptions } from "../EditorParts";
import { secondary } from "../styles";
import ClockInput from "./ClockInput";
import { Actions, Panel, Slot, useEditor, useTime } from "./context";
import PickDialog from "./PickDialog";
import Popup from "./Popup";
import TextBox from "./TextBox";
import { Flag, Lane } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

const LABEL: Record<CardKind, string> = { video: "Video", playlist: "Playlist", channel: "Channel" };
const KINDS: CardKind[] = ["video", "playlist", "channel"];
const TEASE = 5;
const round = "grid size-10 shrink-0 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted";

function Teaser({ cards, textOf }: { cards: InfoCard[]; textOf: (card: InfoCard) => string }) {
  const time = useTime();
  const card = cards.filter((c) => time >= c.at - 0.05 && time < c.at + TEASE).sort((a, b) => b.at - a.at)[0];
  return (
    card && (
      <div className="absolute top-1.5 right-2 flex max-w-[90%] items-center gap-2 text-white">
        <span className="flex h-9 min-w-0 items-center rounded-full bg-black/60 px-4 font-medium">
          <span className="truncate">{textOf(card)}</span>
        </span>
        <Icon name="info" className="shrink-0" />
      </div>
    )
  );
}

export default function Cards({ data, onClose, onSaved }: { data: EditorData; onClose: () => void; onSaved: () => void }) {
  const { video, player, seek } = useEditor();
  const max = Math.max(0, video.duration - 1);
  const options = useEditorOptions(video.id);
  const { value: cards, change, steps } = useHistory(data.cards);
  const [open, setOpen] = useState<string | null>(data.cards[0]?.id ?? null);
  const [known, setKnown] = useState<Record<string, Target>>(data.targets);
  const [choosing, setChoosing] = useState<{ kind: CardKind; id?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const full = cards.length >= MAX_CARDS;
  const ready = JSON.stringify(cards) !== JSON.stringify(data.cards) && cards.every((c) => c.kind !== "channel" || c.message?.trim());
  const titleOf = (card: InfoCard) => known[card.target]?.title ?? "";

  const update = (id: string, patch: Partial<InfoCard>, tag: string | null) => {
    change((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)), tag);
    if (patch.at !== undefined) seek(patch.at);
  };
  const pick = (card: InfoCard) => {
    setOpen(card.id);
    seek(card.at);
  };
  const choose = (target: string, details: Target) => {
    const { kind, id } = choosing!;
    setChoosing(null);
    setKnown((all) => ({ ...all, [target]: details }));
    if (id) return update(id, { target }, null);
    const card: InfoCard = { id: crypto.randomUUID(), kind, target, at: Math.min(max, player.current!.currentTime) };
    change((list) => [...list, card]);
    setOpen(card.id);
  };
  const save = async () => {
    setSaving(true);
    const result = await saveCards(video.id, cards).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    if ("error" in result) return toast(result.error);
    toast("Cards saved");
    onSaved();
  };
  const choices = KINDS.map((kind) => ({ text: LABEL[kind], onPick: () => setChoosing({ kind }) }));

  return (
    <>
      <Actions ready={ready} saving={saving} onBack={onClose} onSave={save} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      {cards.length === 0 ? (
        <Slot name="panel">
          <div className="overflow-y-auto px-10 pt-6">
            <p className="-ml-1 flex h-8 items-center text-muted">Select a type of card to begin:</p>
            {choices.map(({ text, onPick }) => (
              <div key={text} className="flex h-[53px] items-center border-b border-studio-border pr-4 pl-4">
                <span className="flex-1">{text}</span>
                <button type="button" aria-label={`Add ${text.toLowerCase()} card`} onClick={onPick} className={round}>
                  <Icon name="add" />
                </button>
              </div>
            ))}
          </div>
        </Slot>
      ) : (
        <Panel
          top={
            <Popup label="Add card" choices={choices} disabled={full} className={secondary}>
              <Icon name="add" />
              Card
            </Popup>
          }
        >
          {cards.map((card) => {
            const target = known[card.target];
            const on = card.id === open;
            return (
              <section key={card.id} aria-label={`${LABEL[card.kind]} card`} className="border-b border-studio-border">
                <div className={`flex h-12 items-center border-l-4 pr-[17px] pl-6 ${on ? "border-text bg-hover" : "border-transparent hover:bg-hover"}`}>
                  <button type="button" aria-expanded={on} onClick={() => (on ? setOpen(null) : pick(card))} className="h-full min-w-0 flex-1 truncate text-left">
                    {LABEL[card.kind]}: {titleOf(card)}
                  </button>
                  <span className="ml-3">
                    <ClockInput label="Start time" value={card.at} max={max} onChange={(at) => update(card.id, { at }, null)} />
                  </span>
                  <button type="button" aria-label={on ? "Collapse" : "Expand"} onClick={() => (on ? setOpen(null) : pick(card))} className={`${round} ml-1.5`}>
                    <Icon name={on ? "chevronUp" : "chevronDown"} size={20} />
                  </button>
                  <button type="button" aria-label="Delete card" onClick={() => change((list) => list.filter((c) => c.id !== card.id))} className={round}>
                    <Icon name="trash" />
                  </button>
                </div>
                {on && (
                  <div className="space-y-4 px-7 py-4">
                    <div className="flex items-center gap-4">
                      {target?.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={target.image} alt="" className={card.kind === "channel" ? "mx-[26px] size-[68px] rounded-full object-cover" : "aspect-video w-[120px] rounded-lg object-cover"} />
                      ) : (
                        <span className="aspect-video w-[120px] rounded-lg bg-chip" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-medium">{target?.title}</span>
                        <span className="text-xs text-muted">{card.kind === "playlist" ? `${target?.note} videos` : target?.note}</span>
                      </span>
                      <button type="button" aria-label={`Change ${card.kind}`} onClick={() => setChoosing({ kind: card.kind, id: card.id })} className={round}>
                        <Icon name="edit" />
                      </button>
                    </div>
                    <TextBox label={`Custom message (${card.kind === "channel" ? "required" : "optional"})`} value={card.message} onChange={(message) => update(card.id, { message }, `${card.id}message`)} />
                    <TextBox label="Teaser text (optional)" value={card.teaser} onChange={(teaser) => update(card.id, { teaser }, `${card.id}teaser`)} />
                  </div>
                )}
              </section>
            );
          })}
        </Panel>
      )}
      <Slot name="stage">
        <Teaser cards={cards} textOf={(card) => card.teaser || titleOf(card)} />
      </Slot>
      <Slot name="lanes">
        <Lane
          icon={<Icon name="info" />}
          active
          action={
            <Popup label="Add card at this time" choices={choices} disabled={full} className={round}>
              <Icon name="add" />
            </Popup>
          }
        >
          {cards.map((card) => (
            <Flag key={card.id} label={`${LABEL[card.kind]}: ${titleOf(card)}`} at={card.at} max={max} selected={card.id === open} onPick={() => pick(card)} onChange={(at, tag) => update(card.id, { at }, tag)} />
          ))}
        </Lane>
      </Slot>
      {choosing && <PickDialog kind={choosing.kind} options={options} onClose={() => setChoosing(null)} onPick={choose} />}
    </>
  );
}
