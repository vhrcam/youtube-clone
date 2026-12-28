"use client";

import { Fragment, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { type Blur, blurAt, type EditState, type Face, MAX_BLURS, type Moves, type Range } from "@/lib/editTypes";
import { secondary } from "../styles";
import { FPS } from "./clock";
import ClockInput from "./ClockInput";
import { Panel, pull, Slot, useEditor, useTime } from "./context";
import FacePicker from "./FacePicker";
import { BlurIcon, RadioDot, ShapesIcon } from "./icons";
import Popup from "./Popup";
import SaveEdit from "./SaveEdit";
import { Band, Bar, Lane, type Part, ROW } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

type Item = Blur & { id: string };
type Grip = [x: number, y: number];

const GRIPS: Grip[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const LEAST = 0.03;
const SHORTEST = 0.1;
const round = "grid size-10 shrink-0 place-items-center rounded-full hover:bg-hover";
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const nameOf = (b: Blur) => (b.face === undefined ? "Custom blur" : "Face blur");

function stretch(from: number, size: number, grip: number, by: number): [from: number, size: number] {
  if (!grip) return [from, size];
  if (grip > 0) return [from, clamp(size + by, LEAST, 1 - from)];
  const start = clamp(from + by, 0, from + size - LEAST);
  return [start, from + size - start];
}

function useTrack({ face, track, box, at, start, end }: Blur) {
  const { video } = useEditor();
  const url = track && face === undefined ? `/api/studio/track?id=${video.id}&box=${[...box, at, start, end].map((n) => n.toFixed(4))}` : null;
  const [found, setFound] = useState<{ url: string; moves: Moves } | null>(null);
  useEffect(() => {
    if (!url) return;
    const stop = new AbortController();
    const timer = setTimeout(
      () =>
        fetch(url, { signal: stop.signal })
          .then((r) => r.json())
          .then((moves: Moves) => setFound({ url, moves }), () => {}),
      300,
    );
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [url]);
  return found?.url === url ? found.moves : null;
}

function Area({ blur, face, selected, onPick, onChange }: { blur: Item; face?: Face; selected: boolean; onPick: () => void; onChange: (patch: Partial<Blur>, tag: string) => void }) {
  const { player } = useEditor();
  const time = useTime();
  const track = useTrack(blur);
  const [, , w, h] = blur.box;
  const [x, y] = blurAt(blur, face?.moves ?? track, time);
  if (time < blur.start || time > blur.end) return null;

  const drag = (e: React.PointerEvent, grip?: Grip) => {
    const { width, height } = e.currentTarget.closest("[data-stage]")!.getBoundingClientRect();
    const el = player.current!;
    const tag = String(e.timeStamp);
    el.pause();
    onPick();
    pull(e, (dx, dy) => {
      const [mx, my] = [dx / width, dy / height];
      const [[left, across], [top, down]] = grip ? [stretch(x, w, grip[0], mx), stretch(y, h, grip[1], my)] : [[clamp(x + mx, 0, 1 - w), w], [clamp(y + my, 0, 1 - h), h]];
      onChange({ box: [left, top, across, down], at: el.currentTime }, tag);
    });
  };
  const keys: Record<string, Grip> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  return (
    <div className="pointer-events-auto absolute" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}>
      <button
        type="button"
        aria-label={nameOf(blur)}
        aria-pressed={selected}
        onFocus={onPick}
        onPointerDown={drag}
        onKeyDown={(e) => {
          const by = keys[e.key];
          if (!by) return;
          e.preventDefault();
          onChange({ box: [clamp(x + by[0] / 200, 0, 1 - w), clamp(y + by[1] / 200, 0, 1 - h), w, h], at: player.current!.currentTime }, `${blur.id}keys`);
        }}
        className={`block size-full cursor-move ${blur.shape === "oval" ? "rounded-full" : ""}`}
        style={{ backdropFilter: `blur(min(${w * 20}cqw, ${h * 20}cqh))` }}
      />
      {selected && (
        <>
          <span className="pointer-events-none absolute inset-0 border border-[#3ea6ff]" />
          {GRIPS.map((grip) => (
            <span
              key={String(grip)}
              onPointerDown={(e) => drag(e, grip)}
              className={`absolute size-2.5 -translate-1/2 touch-none rounded-full bg-[#3ea6ff] ${!grip[0] ? "cursor-ns-resize" : !grip[1] ? "cursor-ew-resize" : grip[0] === grip[1] ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
              style={{ left: `${(grip[0] + 1) * 50}%`, top: `${(grip[1] + 1) * 50}%` }}
            />
          ))}
        </>
      )}
    </div>
  );
}

function Pick({ label, on, sample, onPick }: { label: string; on: boolean; sample?: string; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className="flex h-[50px] items-center gap-3 rounded-lg bg-chip pr-5 pl-5 hover:bg-chip-hover">
      <RadioDot on={on} />
      <span className="flex-1 text-left">{label}</span>
      {sample && <span className={`size-6 bg-[#909090] dark:bg-[#aaa] ${sample}`} />}
    </button>
  );
}

export default function Blurs({ faceBlur, onClose, onSaved }: { faceBlur: boolean; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const { video, player, seek } = useEditor();
  const { duration } = video;
  const { value: blurs, change, steps } = useHistory<Item[]>(faceBlur ? [] : [{ id: "first", shape: "box", track: true, box: [0.4, 0.4, 0.2, 0.2], at: 0, start: 0, end: duration }]);
  const [open, setOpen] = useState<string | null>("first");
  const [picking, setPicking] = useState(faceBlur);
  const [faces, setFaces] = useState<Face[]>([]);
  const current = blurs.find((b) => b.id === open);

  const update = (id: string, patch: Partial<Blur>, tag: string | null = null) => change((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)), tag);
  const add = () => {
    const blur: Item = { id: crypto.randomUUID(), shape: "box", track: true, box: [0.4, 0.4, 0.2, 0.2], at: player.current!.currentTime, start: 0, end: duration };
    change((list) => [...list, blur]);
    setOpen(blur.id);
  };
  const addFaces = (found: Face[], picked: number[]) => {
    const added = picked.filter((i) => !blurs.some((b) => b.face === i)).map((i): Item => {
      const { box, at, start, end } = found[i];
      return { id: crypto.randomUUID(), face: i, shape: "oval", track: true, box, at, start, end };
    });
    setFaces(found);
    change((list) => [...list.filter((b) => b.face === undefined || picked.includes(b.face)), ...added]);
    setPicking(false);
    if (!added.length) return;
    setOpen(added[0].id);
    seek(added[0].at);
  };
  const time = (id: string, [start, end]: Range, tag: string | null, part: Part) => {
    update(id, { start, end }, tag);
    seek(part === "end" ? end - 1 / FPS : start);
  };

  return (
    <>
      <SaveEdit ready={blurs.length > 0} change={() => ({ blurs })} onClose={onClose} onSaved={onSaved} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Panel
        top={
          <Popup
            label="Add blur"
            disabled={blurs.length >= MAX_BLURS}
            choices={[
              { text: "Face blur", onPick: () => setPicking(true) },
              { text: "Custom blur", onPick: add },
            ]}
            className={secondary}
          >
            <Icon name="add" />
            Blur
          </Popup>
        }
      >
        {current && (
          <div className="pr-8 pl-6">
            <div className="-mr-3 flex h-12 items-center gap-2">
              <span className="flex-1">{nameOf(current)}</span>
              <ClockInput label="Blur start" value={current.start} max={current.end - SHORTEST} onChange={(t) => time(current.id, [t, current.end], null, "start")} />
              -
              <ClockInput label="Blur end" value={current.end} min={current.start + SHORTEST} max={duration} onChange={(t) => time(current.id, [current.start, t], null, "end")} />
              <button
                type="button"
                aria-label="Delete blur"
                onClick={() => {
                  change((list) => list.filter((b) => b.id !== current.id));
                  setOpen(blurs.findLast((b) => b.id !== current.id)?.id ?? null);
                }}
                className={round}
              >
                <Icon name="trash" />
              </button>
            </div>
            {current.face === undefined && (
              <>
                <p className="mt-3 mb-2 text-muted">Blur shape:</p>
                <div role="radiogroup" aria-label="Blur shape" className="grid grid-cols-2 gap-2">
                  <Pick label="Rectangle" on={current.shape === "box"} sample="rounded-sm" onPick={() => update(current.id, { shape: "box" })} />
                  <Pick label="Oval" on={current.shape === "oval"} sample="rounded-full" onPick={() => update(current.id, { shape: "oval" })} />
                </div>
                <p className="mt-5 mb-2 text-muted">Blur behavior:</p>
                <div role="radiogroup" aria-label="Blur behavior" className="grid grid-cols-2 gap-2">
                  <Pick label="Track object" on={current.track} onPick={() => update(current.id, { track: true })} />
                  <Pick label="Fix blur position" on={!current.track} onPick={() => update(current.id, { track: false })} />
                </div>
              </>
            )}
          </div>
        )}
      </Panel>
      <Slot name="stage">
        <div data-stage className="absolute inset-0 overflow-hidden [container-type:size]">
          {blurs.map((b) => (
            <Area key={b.id} blur={b} face={faces[b.face ?? -1]} selected={b.id === open} onPick={() => setOpen(b.id)} onChange={(patch, tag) => update(b.id, patch, tag)} />
          ))}
        </div>
      </Slot>
      <Slot name="lanes">
        <Lane icon={<BlurIcon />} active rows={blurs.length}>
          {blurs.map((b, row) => (
            <Fragment key={b.id}>
              <Band range={[0, duration]} row={row} />
              <Bar name={nameOf(b)} range={[b.start, b.end]} row={row} selected={b.id === open} limits={[0, duration]} least={SHORTEST} onPick={() => setOpen(b.id)} onChange={(range, tag, part) => time(b.id, range, tag, part)} />
              <span className="pointer-events-none absolute left-1 grid h-6 place-items-center text-cta-text" style={{ top: 12 + row * ROW }}>
                {b.face === undefined ? <ShapesIcon size={18} /> : <span className="size-[22px] rounded-full bg-cover" style={{ backgroundImage: `url(${faces[b.face].image})` }} />}
              </span>
            </Fragment>
          ))}
        </Lane>
      </Slot>
      {picking && <FacePicker picked={blurs.flatMap((b) => b.face ?? [])} onClose={() => setPicking(false)} onApply={addFaces} />}
    </>
  );
}
