"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { importEndScreen, saveEndScreen } from "@/lib/actions/endscreens";
import type { EditorData } from "@/lib/editorData";
import {
  AREA,
  ELEMENT_LABEL,
  type ElementKind,
  elementName,
  elementShape,
  elementSize,
  END_MAX,
  END_MIN,
  type EndScreenElement,
  endScreenStart,
  MAX_ELEMENTS,
  PICK_LABEL,
  type Target,
  TEMPLATES,
  type VideoPick,
} from "@/lib/endscreenLayout";
import { useEditorOptions, VideoPicker } from "../EditorParts";
import StudioDialog from "../StudioDialog";
import { secondary } from "../styles";
import ClockInput from "./ClockInput";
import { Actions, Panel, pull, Slot, useEditor, useTime } from "./context";
import { overlay } from "./Editor";
import { GridIcon } from "./icons";
import PickDialog, { type PickKind } from "./PickDialog";
import Popup, { type Choice } from "./Popup";
import TextBox from "./TextBox";
import { Band, Bar, Lane } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

type New = Pick<EndScreenElement, "kind" | "pick" | "target">;

const PICK_TEXT: Partial<Record<VideoPick, string>> = {
  recent: "Automatically feature the most recently uploaded long form video",
  best: "Allow YouTube to select a video from your channel to best suit the viewer",
};
const SPOTS = [0.33, 0.147, 0.51].flatMap((top) => [0.339, 0.04, 0.637].map((left) => ({ left, top })));
const COLUMNS = 40;
const REACH = 0.012;
const round = "grid size-10 shrink-0 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted";
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const frameOf = (e: React.PointerEvent) => e.currentTarget.closest("[data-frame]")!.getBoundingClientRect();
const boxOf = (el: EndScreenElement) => ({ left: el.left, top: el.top, ...elementSize(el.kind, el.width) });
const percent = (box: ReturnType<typeof boxOf>) => Object.fromEntries(Object.entries(box).map(([k, v]) => [k, `${v * 100}%`]));
const line = (at: number, size: number, others: [start: number, size: number][]) => others.flatMap(([s, z]) => [s, s + z - size, s + (z - size) / 2]).find((guide) => Math.abs(guide - at) < REACH);

function Placed({ el, name, target, selected, onPick, onMove, onSize }: { el: EndScreenElement; name: string; target?: Target; selected: boolean; onPick: () => void; onMove: (left: number, top: number, tag: string) => void; onSize: (width: number, right: boolean, bottom: boolean, tag: string) => void }) {
  const time = useTime();
  const box = boxOf(el);
  const flat = el.kind === "video" || el.kind === "playlist";
  const on = time >= el.start - 0.05 && (el.end === undefined || time < el.end);
  const drag = (e: React.PointerEvent) => {
    const { width, height } = frameOf(e);
    const tag = String(e.timeStamp);
    onPick();
    pull(e, (dx, dy) => onMove(box.left + dx / width, box.top + dy / height, tag));
  };
  const keys: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  return (
    <div className={`pointer-events-auto absolute ${selected ? "z-10" : ""}`} style={percent(box)}>
      <button
        type="button"
        aria-label={name}
        aria-pressed={selected}
        onFocus={onPick}
        onPointerDown={drag}
        onKeyDown={(e) => {
          const by = keys[e.key];
          if (!by) return;
          e.preventDefault();
          onMove(box.left + by[0] / 200, box.top + by[1] / 200, `${el.id}keys`);
        }}
        className={`relative block size-full cursor-move overflow-hidden border text-left text-[clamp(9px,2.6cqw,14px)] leading-tight font-medium ${flat ? "" : "rounded-full"} ${selected ? "border-[#3ea6ff]" : "border-white"} ${on ? (target?.image ? "bg-black text-white" : selected ? "bg-[#3ea6ff] text-black" : "bg-[#e5e5e5] text-black") : "bg-white/15 text-transparent"}`}
      >
        {on && target?.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={target.image} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
        )}
        {on && flat && (
          <>
            <span className={`absolute inset-x-0 top-0 line-clamp-2 px-[5%] pt-[4%] ${target?.image ? "[text-shadow:0_1px_3px_#000]" : ""}`}>{target?.title ?? name}</span>
            {target && (
              <span className="absolute right-[3%] bottom-[5%] flex items-center gap-1 rounded-sm bg-black/80 px-1.5 py-0.5">
                {el.kind === "playlist" && <Icon name="playlists" size={14} />}
                {target.note}
              </span>
            )}
          </>
        )}
      </button>
      {selected &&
        [0, 1, 2, 3].map((i) => {
          const [right, bottom] = [i % 2 === 1, i > 1];
          return (
            <span
              key={i}
              onPointerDown={(e) => {
                const { width } = frameOf(e);
                const tag = String(e.timeStamp);
                pull(e, (dx) => onSize(box.width + ((right ? 1 : -1) * dx) / width, right, bottom, tag));
              }}
              className={`absolute size-2.5 -translate-1/2 touch-none rounded-full bg-[#3ea6ff] ${right === bottom ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
              style={{ left: right ? "100%" : 0, top: bottom ? "100%" : 0 }}
            />
          );
        })}
    </div>
  );
}

function Option({ checked, disabled = false, title, text, onPick, children }: { checked: boolean; disabled?: boolean; title: string; text?: string; onPick: () => void; children?: React.ReactNode }) {
  return (
    <div className={`flex items-center gap-4 py-3 pr-5 pl-[30px] ${disabled ? "opacity-50" : ""}`}>
      <button type="button" role="radio" aria-checked={checked} aria-label={title} disabled={disabled} onClick={onPick} className="grid size-[21px] shrink-0 place-items-center rounded-full border-2 border-text">
        {checked && <span className="size-2.5 rounded-full bg-text" />}
      </button>
      <span className="min-w-0 flex-1 truncate font-medium">
        {title}
        {text && <span className="block font-normal whitespace-normal text-muted">{text}</span>}
      </span>
      {children}
    </div>
  );
}

export default function EndScreens({ data, onClose, onSaved }: { data: EditorData; onClose: () => void; onSaved: () => void }) {
  const { video, player, seek } = useEditor();
  const { duration } = video;
  const first = endScreenStart(duration);
  const options = useEditorOptions(video.id);
  const { value: elements, change, steps } = useHistory(data.endScreen);
  const [open, setOpen] = useState<string | null>(data.endScreen[0]?.id ?? null);
  const [known, setKnown] = useState<Record<string, Target>>(data.targets);
  const [choosing, setChoosing] = useState<{ kind: PickKind; id?: string } | "import" | null>(null);
  const [snap, setSnap] = useState({ grid: true, element: true });
  const [saving, setSaving] = useState(false);
  const current = elements.find((e) => e.id === open);
  const taken = (pick: VideoPick) => elements.some((e) => e.id !== open && e.pick === pick);

  useEffect(() => {
    if (player.current && player.current.currentTime < first) seek(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const own = options ? { title: options.channel.name, image: options.channel.avatar, note: "" } : known.own;
  const targetOf = (el: EndScreenElement) => (el.kind === "subscribe" ? own : el.target ? known[el.target] : undefined);
  const nameOf = (el: EndScreenElement) => elementName(el, known);

  const update = (id: string, patch: Partial<EndScreenElement>, tag: string | null = null) => change((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)), tag);
  const insert = (added: New) => {
    const size = elementSize(added.kind);
    const free = SPOTS.find((s) =>
      elements.every((e) => {
        const b = boxOf(e);
        return s.left >= b.left + b.width || b.left >= s.left + size.width || s.top >= b.top + b.height || b.top >= s.top + size.height;
      }),
    );
    const el: EndScreenElement = { id: crypto.randomUUID(), ...(free ?? SPOTS[0]), start: first, ...added };
    change((list) => [...list, el]);
    setOpen(el.id);
  };
  const add = (kind: ElementKind) => {
    const pick = (["best", "recent"] as const).find((p) => !elements.some((e) => e.pick === p));
    if (kind === "subscribe") insert({ kind });
    else if (kind === "video" && pick) insert({ kind, pick });
    else setChoosing({ kind });
  };
  const choose = (id: string, target: Target) => {
    if (!choosing || choosing === "import") return;
    setKnown((all) => ({ ...all, [id]: target }));
    const picked = { target: id, ...(choosing.kind === "video" && { pick: "specific" as const }) };
    if (choosing.id) update(choosing.id, picked);
    else insert({ kind: choosing.kind, ...picked });
    setChoosing(null);
  };
  const fill = (slots: (typeof TEMPLATES)[number]["slots"]) => {
    const playlist = options?.playlists[0];
    if (playlist) setKnown((all) => ({ ...all, [playlist.id]: { title: playlist.title, image: playlist.thumbnail, note: String(playlist.count) } }));
    const list = slots
      .filter((s) => s.kind !== "playlist" || playlist)
      .map((s, i): EndScreenElement => ({ id: crypto.randomUUID(), ...s, start: first, ...(s.kind === "video" && { pick: i ? "recent" : "best" }), ...(s.kind === "playlist" && { target: playlist!.id }) }));
    change(() => list);
    setOpen(list[0].id);
  };
  const bringIn = async (from: string) => {
    setChoosing(null);
    const result = await importEndScreen(video.id, from).catch(() => null);
    if (!result) return toast("Couldn't import the end screen");
    const later = duration - result.duration;
    const list = result.elements.map((e) => ({ ...e, id: crypto.randomUUID(), start: clamp(e.start + later, first, duration - END_MIN), ...(e.end && { end: e.end + later }) }));
    setKnown((all) => ({ ...all, ...result.targets }));
    change(() => list);
    setOpen(list[0]?.id ?? null);
  };

  const move = (el: EndScreenElement, left: number, top: number, tag: string) => {
    const { width, height } = boxOf(el);
    const others = elements.filter((e) => e.id !== el.id).map(boxOf);
    const x = snap.element ? line(left, width, others.map((o) => [o.left, o.width])) : undefined;
    const y = snap.element ? line(top, height, others.map((o) => [o.top, o.height])) : undefined;
    const step = (n: number, by: number) => (snap.grid && !tag.endsWith("keys") ? Math.round(n / by) * by : n);
    update(el.id, { left: clamp(x ?? step(left, 1 / COLUMNS), AREA.left, AREA.right - width), top: clamp(y ?? step(top, 16 / 9 / COLUMNS), AREA.top, AREA.bottom - height) }, tag);
  };
  const resize = (el: EndScreenElement, wanted: number, right: boolean, bottom: boolean, tag: string) => {
    const box = boxOf(el);
    const { min, max, ratio } = elementShape(el.kind);
    const across = right ? AREA.right - box.left : box.left + box.width - AREA.left;
    const down = bottom ? AREA.bottom - box.top : box.top + box.height - AREA.top;
    const width = clamp(wanted, min, Math.min(max, across, down / ratio));
    update(el.id, { width, left: right ? box.left : box.left + box.width - width, top: bottom ? box.top : box.top + box.height - width * ratio }, tag);
  };
  const time = (el: EndScreenElement, [start, end]: [number, number], tag: string | null = null) => {
    const last = el.end ?? duration;
    update(el.id, { start, end: end > duration - 0.05 ? undefined : end }, tag);
    seek(start === el.start && end !== last ? end - 0.05 : start);
  };
  const save = async () => {
    setSaving(true);
    const result = await saveEndScreen(video.id, elements).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    if ("error" in result) return toast(result.error);
    toast("End screen saved");
    onSaved();
  };

  const choices: Choice[] = (["video", "playlist", "subscribe", "channel"] as const).map((kind) => ({
    text: ELEMENT_LABEL[kind],
    disabled: kind === "subscribe" && elements.some((e) => e.kind === kind),
    onPick: () => add(kind),
  }));
  const full = elements.length >= MAX_ELEMENTS;
  const edit = (kind: PickKind) => (
    <button type="button" aria-label={`Change ${kind}`} onClick={() => setChoosing({ kind, id: open! })} className={round}>
      <Icon name="edit" />
    </button>
  );

  return (
    <>
      <Actions ready={JSON.stringify(elements) !== JSON.stringify(data.endScreen)} saving={saving} onBack={onClose} onSave={save} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Panel
        top={
          <>
            <Popup label="Add element" choices={choices} disabled={full} className={secondary}>
              <Icon name="add" />
              Element
            </Popup>
            {!current && (
              <button type="button" onClick={() => setChoosing("import")} className={secondary}>
                Import from video
              </button>
            )}
          </>
        }
      >
        {current ? (
          <>
            <div className="flex items-center gap-2 pb-2 pl-[30px] pr-5">
              <span className="flex-1 text-muted">{ELEMENT_LABEL[current.kind]} element</span>
              <button
                type="button"
                aria-label="Delete element"
                onClick={() => {
                  change((list) => list.filter((e) => e.id !== current.id));
                  setOpen(elements.find((e) => e.id !== current.id)?.id ?? null);
                }}
                className={round}
              >
                <Icon name="trash" />
              </button>
              <ClockInput label="Start time" value={current.start} min={Math.max(first, (current.end ?? duration) - END_MAX)} max={(current.end ?? duration) - END_MIN} onChange={(t) => time(current, [t, current.end ?? duration])} />–
              <ClockInput label="End time" value={current.end ?? duration} min={current.start + END_MIN} max={duration} onChange={(t) => time(current, [current.start, t])} />
            </div>
            {current.kind === "video" &&
              (["recent", "best"] as const).map((pick) => (
                <Option key={pick} checked={(current.pick ?? "best") === pick} disabled={taken(pick)} title={PICK_LABEL[pick]} text={PICK_TEXT[pick]} onPick={() => update(current.id, { pick, target: undefined })} />
              ))}
            {current.kind === "video" && (
              <Option checked={current.pick === "specific"} title={current.pick === "specific" ? nameOf(current) : PICK_LABEL.specific} onPick={() => setChoosing({ kind: "video", id: current.id })}>
                {current.pick === "specific" && edit("video")}
              </Option>
            )}
            {(current.kind === "playlist" || current.kind === "channel") && (
              <div className="flex items-center gap-2 pr-5 pl-[30px]">
                <span className="min-w-0 flex-1 truncate font-medium">{nameOf(current)}</span>
                {edit(current.kind)}
              </div>
            )}
            {current.kind === "subscribe" && <p className="pr-5 pl-[30px]">Encourage viewers to subscribe to {own?.title ?? "your channel"}</p>}
            {current.kind === "channel" && (
              <div className="mt-3 pr-5 pl-[30px]">
                <TextBox label="Custom message (required)" value={current.message} onChange={(message) => update(current.id, { message }, `${current.id}message`)} />
              </div>
            )}
          </>
        ) : (
          <div className="grid grid-cols-2 gap-5 px-6 pb-6">
            {TEMPLATES.map((t) => (
              <button key={t.name} type="button" onClick={() => fill(t.slots)} className="group">
                <span className="relative block aspect-video rounded-lg border border-studio-border group-hover:border-text">
                  {t.slots.map((s, i) => (
                    <span key={i} className={`absolute bg-[#909090] ${s.kind === "subscribe" ? "rounded-full" : ""}`} style={percent({ ...s, ...elementSize(s.kind) })} />
                  ))}
                  <Icon name="add" className="absolute top-1/2 left-1/2 hidden -translate-1/2 group-hover:block" />
                </span>
                <span className="mt-2 block text-left">{t.name}</span>
              </button>
            ))}
          </div>
        )}
      </Panel>
      <Slot name="stage">
        <div className="absolute inset-0 grid place-items-center [container-type:size]">
          <div data-frame className="relative aspect-video w-[min(100cqw,calc(100cqh*16/9))]">
            <div
              onPointerDown={() => setOpen(null)}
              className="pointer-events-auto absolute border border-white/70 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.35)_0_2%,rgba(0,0,0,0.25)_2%_4%)]"
              style={percent({ left: AREA.left, top: AREA.top, width: AREA.right - AREA.left, height: AREA.bottom - AREA.top })}
            />
            {elements.map((el) => (
              <Placed
                key={el.id}
                el={el}
                name={nameOf(el)}
                target={targetOf(el)}
                selected={el.id === open}
                onPick={() => setOpen(el.id)}
                onMove={(left, top, tag) => move(el, left, top, tag)}
                onSize={(width, right, bottom, tag) => resize(el, width, right, bottom, tag)}
              />
            ))}
          </div>
        </div>
      </Slot>
      <Slot name="controls">
        <Popup
          label="Snapping"
          className={overlay}
          choices={[
            { text: "Snap to grid", on: snap.grid, onPick: () => setSnap({ ...snap, grid: !snap.grid }) },
            { text: "Snap to element", on: snap.element, onPick: () => setSnap({ ...snap, element: !snap.element }) },
          ]}
        >
          <GridIcon />
        </Popup>
      </Slot>
      <Slot name="lanes">
        <Lane
          icon={<Icon name="endScreen" />}
          active
          rows={elements.length}
          action={
            <Popup label="Add element to the end screen" choices={choices} disabled={full} className={round}>
              <Icon name="add" />
            </Popup>
          }
        >
          {(elements.length ? elements : [null]).map((el, row) => (
            <Band key={el?.id ?? "empty"} range={[first, duration]} row={row} />
          ))}
          {elements.map((el, row) => (
            <Bar
              key={el.id}
              name={nameOf(el)}
              range={[el.start, el.end ?? duration]}
              row={row}
              selected={el.id === open}
              limits={[first, duration]}
              least={END_MIN}
              onPick={() => setOpen(el.id)}
              onChange={(range, tag) => time(el, range, tag)}
            >
              {nameOf(el)}
            </Bar>
          ))}
        </Lane>
      </Slot>
      {choosing === "import" ? (
        <StudioDialog title="Import from video" scroll onClose={() => setChoosing(null)}>
          {options && !options.importable.length ? <p className="text-sm text-muted">None of your other videos have an end screen yet.</p> : <VideoPicker own options={options && { ...options, videos: options.importable }} onPick={(v) => bringIn(v.id)} />}
        </StudioDialog>
      ) : (
        choosing && <PickDialog kind={choosing.kind} options={options} onClose={() => setChoosing(null)} onPick={choose} />
      )}
    </>
  );
}
