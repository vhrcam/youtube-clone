"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { importEndScreen, saveEndScreen, type PickChannel } from "@/lib/actions/endscreens";
import { ELEMENT_LABEL, elementSize, END_MAX, endScreenLatest, endScreenStart, MAX_ELEMENTS, PICK_LABEL, TEMPLATES, TEXT_MAX, type ElementKind, type EndScreenElement, type VideoPick } from "@/lib/endscreenLayout";
import { ChannelPicker, clock, ClockField, EditorShell, PlayButton, PlaylistPicker, useEditorOptions, useHls, VideoPicker, type EditorOptions } from "./EditorParts";

const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const KINDS: ElementKind[] = ["video", "playlist", "subscribe", "channel"];

function Circle({ channel }: { channel: PickChannel | undefined }) {
  return (
    <div className="flex size-full items-center justify-center overflow-hidden rounded-full bg-[#606060] text-3xl font-medium text-white">
      {channel?.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={channel.avatar} alt="" className="size-full object-cover" />
      ) : (
        (channel?.name[0] ?? "").toUpperCase()
      )}
    </div>
  );
}

function Preview({ el, options, channels }: { el: EndScreenElement; options: EditorOptions | null; channels: PickChannel[] }) {
  if (el.kind === "video") {
    if (el.pick === "specific" && el.target)
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={`/vi/${el.target}/mqdefault.jpg`} alt="" className="size-full object-cover" />;
    return (
      <div className="flex size-full flex-col items-center justify-center gap-1 bg-[#3f3f3f] px-2 text-center text-[11px] text-white">
        <Icon name="yourVideos" size={20} />
        {el.pick === "specific" ? "Choose a video" : PICK_LABEL[el.pick ?? "best"]}
      </div>
    );
  }
  if (el.kind === "playlist") {
    const p = options?.playlists.find((x) => x.id === el.target);
    return (
      <div className="relative size-full bg-[#3f3f3f]">
        {p?.thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.thumbnail} alt="" className="size-full object-cover" />
        )}
        <div className="absolute inset-y-0 right-0 flex w-2/5 flex-col items-center justify-center bg-black/80 text-xs text-white">
          {p ? p.count : "Choose"}
          <Icon name="playlists" size={20} />
        </div>
      </div>
    );
  }
  return <Circle channel={el.kind === "subscribe" ? options?.channel : channels.find((c) => c.id === el.target)} />;
}

function TemplateThumb({ slots }: { slots: (typeof TEMPLATES)[number]["slots"] }) {
  return (
    <div className="relative aspect-video w-full rounded bg-[#282828]">
      {slots.map((s, i) => {
        const size = elementSize(s.kind);
        return (
          <span
            key={i}
            className={`absolute bg-[#909090] ${s.kind === "video" || s.kind === "playlist" ? "rounded-sm" : "rounded-full"}`}
            style={{ left: `${s.left * 100}%`, top: `${s.top * 100}%`, width: `${size.width * 100}%`, height: `${size.height * 100}%` }}
          />
        );
      })}
    </div>
  );
}

export default function EndScreenEditor({ videoId, duration, hls, initial, onClose }: { videoId: string; duration: number; hls: string; initial: EndScreenElement[]; onClose: () => void }) {
  const router = useRouter();
  const options = useEditorOptions(videoId);
  const [elements, setElements] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [found, setFound] = useState<PickChannel[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const minStart = endScreenStart(duration);
  const maxStart = endScreenLatest(duration);
  const [time, setTime] = useState(minStart);
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  useHls(videoRef, hls, minStart);

  const windowStart = Math.max(0, duration - END_MAX - 5);
  const span = duration - windowStart;
  const channels = [...(options?.channels ?? []), ...found];
  const current = elements.find((e) => e.id === selected) ?? null;
  const dirty = JSON.stringify(elements) !== JSON.stringify(initial);
  const update = (id: string, patch: Partial<EndScreenElement>) => setElements((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const add = (kind: ElementKind) => {
    const size = elementSize(kind);
    const el: EndScreenElement = { id: uid(), kind, left: (1 - size.width) / 2, top: (1 - size.height) / 2, start: minStart };
    if (kind === "video") el.pick = "best";
    if (kind === "playlist" && options?.playlists[0]) el.target = options.playlists[0].id;
    setElements((list) => [...list, el]);
    setSelected(el.id);
    setMenu(false);
  };

  const applyTemplate = (slots: (typeof TEMPLATES)[number]["slots"]) => {
    setElements(
      slots.map((s) => ({
        id: uid(),
        kind: s.kind,
        left: s.left,
        top: s.top,
        start: minStart,
        ...(s.kind === "video" ? { pick: "best" as VideoPick } : {}),
        ...(s.kind === "playlist" && options?.playlists[0] ? { target: options.playlists[0].id } : {}),
      })),
    );
    setSelected(null);
  };

  const importFrom = async (fromId: string) => {
    const res = await importEndScreen(videoId, fromId);
    setElements(res.elements.map((e) => ({ ...e, id: uid(), start: clamp(duration - (res.duration - e.start), minStart, maxStart) })));
    setImporting(false);
    setSelected(null);
    toast("End screen imported");
  };

  const save = async () => {
    setSaving(true);
    const res = await saveEndScreen(videoId, elements);
    setSaving(false);
    if ("error" in res) return toast(res.error);
    toast("End screen saved");
    router.refresh();
    onClose();
  };

  const drag = (e: React.PointerEvent, el: EndScreenElement) => {
    e.preventDefault();
    setSelected(el.id);
    const box = stage.current!.getBoundingClientRect();
    const size = elementSize(el.kind);
    const [sx, sy, ox, oy] = [e.clientX, e.clientY, el.left, el.top];
    const move = (ev: PointerEvent) => update(el.id, { left: clamp(ox + (ev.clientX - sx) / box.width, 0, 1 - size.width), top: clamp(oy + (ev.clientY - sy) / box.height, 0, 1 - size.height) });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const dragStart = (e: React.PointerEvent, el: EndScreenElement) => {
    e.preventDefault();
    e.stopPropagation();
    setSelected(el.id);
    const track = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const move = (ev: PointerEvent) => update(el.id, { start: Math.round(clamp(windowStart + ((ev.clientX - track.left) / track.width) * span, minStart, maxStart) * 10) / 10 });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const seek = (e: React.MouseEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = clamp(windowStart + ((e.clientX - box.left) / box.width) * span, 0, duration);
    if (videoRef.current) videoRef.current.currentTime = t;
    setTime(t);
  };

  const pct = (t: number) => `${((t - windowStart) / span) * 100}%`;
  const subscribeUsed = elements.some((e) => e.kind === "subscribe");

  let panel: React.ReactNode;
  if (importing) {
    panel = (
      <>
        <button onClick={() => setImporting(false)} className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Icon name="back" size={20} />
          Import from video
        </button>
        {options && !options.importable.length && <p className="text-sm text-muted">None of your other videos have an end screen yet.</p>}
        {options?.importable.map((v) => (
          <button key={v.id} onClick={() => importFrom(v.id)} className="flex w-full items-center gap-3 rounded px-2 py-2 text-left hover:bg-hover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.thumbnail} alt="" className="aspect-video w-[120px] shrink-0 rounded object-cover" />
            <span className="line-clamp-2 text-sm">{v.title}</span>
          </button>
        ))}
      </>
    );
  } else if (current) {
    panel = (
      <>
        <button onClick={() => setSelected(null)} className="mb-4 flex items-center gap-2 text-sm font-medium">
          <Icon name="back" size={20} />
          {ELEMENT_LABEL[current.kind]} element
        </button>
        {current.kind === "video" && (
          <div className="space-y-1">
            {(["recent", "best", "specific"] as VideoPick[]).map((p) => (
              <label key={p} className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
                <input type="radio" checked={(current.pick ?? "best") === p} onChange={() => update(current.id, { pick: p, ...(p === "specific" ? {} : { target: undefined }) })} className="size-4 accent-[#065fd4]" />
                {PICK_LABEL[p]}
              </label>
            ))}
            {current.pick === "specific" && (
              <div className="pt-2">
                <VideoPicker options={options} value={current.target} onPick={(v) => update(current.id, { target: v.id })} />
              </div>
            )}
          </div>
        )}
        {current.kind === "playlist" && <PlaylistPicker playlists={options?.playlists ?? []} value={current.target} onPick={(p) => update(current.id, { target: p.id })} />}
        {current.kind === "subscribe" && <p className="text-sm text-muted">Viewers can subscribe to {options?.channel.name ?? "your channel"} right from the end screen.</p>}
        {current.kind === "channel" && (
          <div className="space-y-4">
            <ChannelPicker
              value={current.target}
              known={channels}
              onPick={(c) => {
                setFound((f) => [...f, c]);
                update(current.id, { target: c.id });
              }}
            />
            <label className="block rounded border border-studio-border px-3 pt-2 pb-2 focus-within:border-blue">
              <span className="block text-xs text-muted">Custom message (required)</span>
              <input value={current.message ?? ""} maxLength={TEXT_MAX} onChange={(e) => update(current.id, { message: e.target.value })} placeholder="Check out this channel" className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
              <span className="mt-1 block text-right text-xs text-muted">{`${(current.message ?? "").length}/${TEXT_MAX}`}</span>
            </label>
          </div>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <ClockField label="Start time" value={current.start} min={minStart} max={maxStart} onChange={(t) => update(current.id, { start: t })} />
          <div className="rounded border border-studio-border px-3 pt-2 pb-2 text-muted">
            <span className="block text-xs">End time</span>
            <span className="mt-1 block text-[15px] tabular-nums">{clock(duration)}</span>
          </div>
        </div>
        <button
          onClick={() => {
            setElements((list) => list.filter((e) => e.id !== current.id));
            setSelected(null);
          }}
          className="mt-6 flex h-9 items-center gap-2 rounded-sm px-3 text-sm font-medium uppercase hover:bg-hover"
        >
          <Icon name="trash" size={20} />
          Delete element
        </button>
      </>
    );
  } else {
    panel = (
      <>
        <div className="relative flex flex-wrap gap-2">
          <button disabled={elements.length >= MAX_ELEMENTS} onClick={() => setMenu((m) => !m)} className="flex h-9 items-center gap-1 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent">
            <Icon name="add" size={20} />
            Element
          </button>
          <button onClick={() => setImporting(true)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            Import from video
          </button>
          {menu && (
            <div className="absolute top-10 left-0 z-10 w-56 rounded-lg bg-studio-card py-2 shadow-xl ring-1 ring-studio-border">
              {KINDS.map((k) => (
                <button key={k} disabled={k === "subscribe" && subscribeUsed} onClick={() => add(k)} className="block w-full px-4 py-2 text-left text-sm hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
                  {ELEMENT_LABEL[k]}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="mt-6 mb-3 text-sm font-medium">Templates</p>
        <div className="grid grid-cols-2 gap-3">
          {TEMPLATES.map((t) => (
            <button key={t.name} onClick={() => applyTemplate(t.slots)} className="rounded p-1 text-left hover:bg-hover">
              <TemplateThumb slots={t.slots} />
              <span className="mt-1 block text-xs text-muted">{t.name}</span>
            </button>
          ))}
        </div>
        <p className="mt-6 text-xs text-muted">
          Add up to {MAX_ELEMENTS} elements to promote your videos, playlists and channel during the last {END_MAX} seconds of your video. At least one has to be a video or playlist.
        </p>
      </>
    );
  }

  return (
    <EditorShell title="End screen" dirty={dirty} saving={saving} onSave={save} onClose={onClose}>
      <aside className="w-[360px] shrink-0 overflow-y-auto border-r border-studio-border bg-studio-card p-4">{panel}</aside>
      <div className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-[880px]">
          <div ref={stage} className="relative aspect-video w-full overflow-hidden bg-black select-none" onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}>
            <video
              ref={videoRef}
              playsInline
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              className="pointer-events-none absolute inset-0 size-full object-contain"
            />
            {elements.map((el) => {
              const size = elementSize(el.kind);
              return (
                <div
                  key={el.id}
                  onPointerDown={(e) => drag(e, el)}
                  className={`absolute cursor-move overflow-hidden ${el.kind === "video" || el.kind === "playlist" ? "rounded-sm" : "rounded-full"} ${el.id === selected ? "outline-2 outline-offset-2 outline-[#3ea6ff]" : ""} ${time < el.start ? "opacity-40" : ""}`}
                  style={{ left: `${el.left * 100}%`, top: `${el.top * 100}%`, width: `${size.width * 100}%`, height: `${size.height * 100}%` }}
                >
                  <Preview el={el} options={options} channels={channels} />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <PlayButton videoRef={videoRef} playing={playing} />
            <span className="text-sm tabular-nums">
              {clock(time)} / {clock(duration)}
            </span>
          </div>
          <div className="mt-2 rounded bg-studio-card p-3">
            <div className="flex">
              <span className="w-32 shrink-0" />
              <div className="relative h-6 flex-1 cursor-pointer border-b border-studio-border" onClick={seek}>
                {Array.from({ length: Math.floor(span / 5) + 1 }, (_, i) => windowStart + i * 5).map((t) => (
                  <span key={t} className="absolute top-0 -translate-x-1/2 text-[11px] text-muted tabular-nums" style={{ left: pct(t) }}>
                    {clock(t)}
                  </span>
                ))}
                <span className="absolute -bottom-px h-2 w-0.5 -translate-x-1/2 bg-[#ff0000]" style={{ left: pct(clamp(time, windowStart, duration)) }} />
              </div>
            </div>
            {elements.map((el) => (
              <div key={el.id} className="flex items-center py-1">
                <button onClick={() => setSelected(el.id)} className={`w-32 shrink-0 truncate pr-2 text-left text-xs ${el.id === selected ? "font-medium text-blue" : "text-muted"}`}>
                  {ELEMENT_LABEL[el.kind]}
                  {el.kind === "video" && el.pick !== "specific" ? `: ${PICK_LABEL[el.pick ?? "best"]}` : ""}
                </button>
                <div className="relative h-7 flex-1 rounded-sm bg-hover" onClick={seek}>
                  <div className={`absolute inset-y-0 right-0 rounded-sm ${el.id === selected ? "bg-[#3ea6ff]/70" : "bg-[#909090]/60"}`} style={{ left: pct(el.start) }} onClick={(e) => (e.stopPropagation(), setSelected(el.id))}>
                    <span onPointerDown={(e) => dragStart(e, el)} className="absolute inset-y-0 -left-1 w-2 cursor-ew-resize rounded-sm bg-white/80" />
                  </div>
                  <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#ff0000]" style={{ left: pct(clamp(time, windowStart, duration)) }} />
                </div>
              </div>
            ))}
            {!elements.length && <p className="py-3 text-center text-xs text-muted">Add an element or pick a template to get started.</p>}
          </div>
        </div>
      </div>
    </EditorShell>
  );
}
