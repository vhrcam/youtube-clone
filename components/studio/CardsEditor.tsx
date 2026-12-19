"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import { saveCards, type PickChannel } from "@/lib/actions/endscreens";
import { MAX_CARDS, TEXT_MAX, type CardKind, type InfoCard } from "@/lib/endscreenLayout";
import { ChannelPicker, clock, ClockField, EditorShell, PlayButton, PlaylistPicker, useEditorOptions, useHls, VideoPicker } from "./EditorParts";

const uid = () => Math.random().toString(36).slice(2, 10);
const LABEL: Record<CardKind, string> = { video: "Video", playlist: "Playlist", channel: "Channel" };
const ICON: Record<CardKind, IconName> = { video: "yourVideos", playlist: "playlists", channel: "account" };
const TEASER_SECONDS = 5;

function TextBox({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (s: string) => void; placeholder: string }) {
  return (
    <label className="block rounded border border-studio-border px-3 pt-2 pb-2 focus-within:border-blue">
      <span className="block text-xs text-muted">{label}</span>
      <input value={value} maxLength={TEXT_MAX} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
      <span className="mt-1 block text-right text-xs text-muted">{`${value.length}/${TEXT_MAX}`}</span>
    </label>
  );
}

export default function CardsEditor({
  videoId,
  duration,
  hls,
  initial,
  titles,
  onClose,
}: {
  videoId: string;
  duration: number;
  hls: string;
  initial: InfoCard[];
  titles: Record<string, string>;
  onClose: () => void;
}) {
  const router = useRouter();
  const options = useEditorOptions(videoId);
  const [cards, setCards] = useState(initial);
  const [names, setNames] = useState(titles);
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [saving, setSaving] = useState(false);
  const [found, setFound] = useState<PickChannel[]>([]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  useHls(videoRef, hls, 0);

  const current = cards.find((c) => c.id === selected) ?? null;
  const dirty = JSON.stringify(cards) !== JSON.stringify(initial);
  const update = (id: string, patch: Partial<InfoCard>) => setCards((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const name = (c: InfoCard) => names[c.target] ?? (c.target ? "" : `Choose a ${LABEL[c.kind].toLowerCase()}`);
  const pick = (id: string, target: string, title: string) => {
    setNames((n) => ({ ...n, [target]: title }));
    update(id, { target });
  };

  const add = (kind: CardKind) => {
    const card: InfoCard = { id: uid(), kind, target: "", at: Math.round(Math.min(time, Math.max(0, duration - 1)) * 10) / 10 };
    setCards((list) => [...list, card]);
    setSelected(card.id);
    setMenu(false);
  };

  const save = async () => {
    setSaving(true);
    const res = await saveCards(videoId, cards);
    setSaving(false);
    if ("error" in res) return toast(res.error);
    toast("Cards saved");
    router.refresh();
    onClose();
  };

  const seekTo = (t: number) => {
    if (videoRef.current) videoRef.current.currentTime = t;
    setTime(t);
  };

  const dragMarker = (e: React.PointerEvent, card: InfoCard) => {
    e.preventDefault();
    e.stopPropagation();
    setSelected(card.id);
    const track = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const move = (ev: PointerEvent) => update(card.id, { at: Math.round(Math.min(duration - 1, Math.max(0, ((ev.clientX - track.left) / track.width) * duration)) * 10) / 10 });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const showing = [...cards].reverse().find((c) => time >= c.at && time < c.at + TEASER_SECONDS);
  const pct = (t: number) => `${(t / Math.max(1, duration)) * 100}%`;

  const panel = current ? (
    <>
      <button onClick={() => setSelected(null)} className="mb-4 flex items-center gap-2 text-sm font-medium">
        <Icon name="back" size={20} />
        {LABEL[current.kind]} card
      </button>
      {current.kind === "video" && <VideoPicker options={options} value={current.target} onPick={(v) => pick(current.id, v.id, v.title)} />}
      {current.kind === "playlist" && <PlaylistPicker playlists={options?.playlists ?? []} value={current.target} onPick={(p) => pick(current.id, p.id, p.title)} />}
      {current.kind === "channel" && (
        <div className="space-y-4">
          <ChannelPicker
            value={current.target}
            known={[...(options?.channels ?? []), ...found]}
            onPick={(c) => {
              setFound((f) => [...f, c]);
              pick(current.id, c.id, c.name);
            }}
          />
          <TextBox label="Custom message (required)" value={current.message ?? ""} onChange={(message) => update(current.id, { message })} placeholder="Check out this channel" />
        </div>
      )}
      <div className="mt-4 space-y-4">
        <TextBox label="Teaser text" value={current.teaser ?? ""} onChange={(teaser) => update(current.id, { teaser })} placeholder={name(current) || "Shown when the card appears"} />
        <ClockField label="Start time" value={current.at} min={0} max={Math.max(0, duration - 1)} onChange={(at) => update(current.id, { at })} />
      </div>
      <button
        onClick={() => {
          setCards((list) => list.filter((c) => c.id !== current.id));
          setSelected(null);
        }}
        className="mt-6 flex h-9 items-center gap-2 rounded-sm px-3 text-sm font-medium uppercase hover:bg-hover"
      >
        <Icon name="trash" size={20} />
        Delete card
      </button>
    </>
  ) : (
    <>
      <div className="relative">
        <button disabled={cards.length >= MAX_CARDS} onClick={() => setMenu((m) => !m)} className="flex h-9 items-center gap-1 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent">
          <Icon name="add" size={20} />
          Card
        </button>
        {menu && (
          <div className="absolute top-10 left-0 z-10 w-56 rounded-lg bg-studio-card py-2 shadow-xl ring-1 ring-studio-border">
            {(["video", "playlist", "channel"] as CardKind[]).map((k) => (
              <button key={k} onClick={() => add(k)} className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-hover">
                <Icon name={ICON[k]} size={20} />
                {LABEL[k]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 space-y-1">
        {[...cards]
          .sort((a, b) => a.at - b.at)
          .map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)} className="flex w-full items-center gap-3 rounded px-2 py-2 text-left hover:bg-hover">
              <Icon name={ICON[c.kind]} size={20} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{c.teaser || name(c)}</span>
                <span className="block text-xs text-muted">
                  {LABEL[c.kind]} • {clock(c.at)}
                </span>
              </span>
            </button>
          ))}
      </div>
      <p className="mt-6 text-xs text-muted">Add up to {MAX_CARDS} cards to point viewers to a video, playlist or channel while they watch. The teaser shows at the start time.</p>
    </>
  );

  return (
    <EditorShell title="Cards" dirty={dirty} saving={saving} onSave={save} onClose={onClose}>
      <aside className="w-[360px] shrink-0 overflow-y-auto border-r border-studio-border bg-studio-card p-4">{panel}</aside>
      <div className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-[880px]">
          <div className="relative aspect-video w-full overflow-hidden bg-black">
            <video ref={videoRef} playsInline onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="absolute inset-0 size-full object-contain" />
            {showing && (
              <div className="absolute top-3 right-3 flex max-w-[60%] items-center gap-2 rounded bg-black/70 py-1.5 pr-2 pl-3 text-sm text-white">
                <span className="truncate">{showing.teaser || name(showing)}</span>
                <Icon name="info" size={20} className="shrink-0" />
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <PlayButton videoRef={videoRef} playing={playing} />
            <span className="text-sm tabular-nums">
              {clock(time)} / {clock(duration)}
            </span>
          </div>
          <div className="mt-2 rounded bg-studio-card px-3 pt-8 pb-3">
            <div
              className="relative h-8 cursor-pointer rounded-sm bg-hover"
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                seekTo(Math.min(duration, Math.max(0, ((e.clientX - box.left) / box.width) * duration)));
              }}
            >
              {cards.map((c) => (
                <span
                  key={c.id}
                  onPointerDown={(e) => dragMarker(e, c)}
                  onClick={(e) => e.stopPropagation()}
                  title={`${LABEL[c.kind]} card at ${clock(c.at)}`}
                  className={`absolute -top-7 flex size-6 -translate-x-1/2 cursor-ew-resize items-center justify-center rounded-full ${c.id === selected ? "bg-[#3ea6ff] text-black" : "bg-[#909090] text-white"}`}
                  style={{ left: pct(c.at) }}
                >
                  <Icon name={ICON[c.kind]} size={14} />
                </span>
              ))}
              {cards.map((c) => (
                <span key={`${c.id}-line`} className={`pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 ${c.id === selected ? "bg-[#3ea6ff]" : "bg-[#909090]"}`} style={{ left: pct(c.at) }} />
              ))}
              <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#ff0000]" style={{ left: pct(time) }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
              <span>0:00</span>
              <span>{clock(duration)}</span>
            </div>
          </div>
        </div>
      </div>
    </EditorShell>
  );
}
