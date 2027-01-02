"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { type EditState, type Fix, MIN_LENGTH, type Range } from "@/lib/editTypes";
import { secondary } from "../styles";
import ClockInput from "./ClockInput";
import { Handle, Panel, Slot, useEditor, useTime } from "./context";
import SaveEdit from "./SaveEdit";
import { ClaimNote } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

type Edits = { trim: Range; cuts: Range[]; draft: { index: number; range: Range } | null };

const SHORTEST = 0.1;
const NEW_CUT = 100;
const GRIP = 12;
const TOOLBAR = 84;
const round = "grid size-10 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted";

const skipTo = (t: number, trim: Range, cuts: Range[]) => cuts.toSorted((a, b) => a[0] - b[0]).reduce((to, [a, b]) => (to >= a && to < b ? b : to), Math.max(t, trim[0]));

function Skipping({ trim, cuts }: { trim: Range; cuts: Range[] }) {
  const { player, playing, seek } = useEditor();
  const time = useTime();
  useEffect(() => {
    if (!playing) return;
    const to = skipTo(time, trim, cuts);
    if (to >= trim[1]) player.current?.pause();
    else if (to > time) seek(to);
  });
  return null;
}

function Frame({ name, range: [a, b], max, gap, colors, onChange }: { name: string; range: Range; max: number; gap: number; colors: string; onChange: (range: Range, t: number, tag: string) => void }) {
  const { scale } = useEditor();
  const grip = `pointer-events-auto absolute inset-y-0 grid cursor-ew-resize place-items-center bg-current ${colors}`;
  const line = <span className="h-7 w-0.5 rounded-full bg-black" />;
  return (
    <>
      <span className={`absolute inset-y-0 border-y-2 border-current ${colors}`} style={{ left: a * scale, width: (b - a) * scale }} />
      <Handle label={`${name} start`} value={a} min={0} max={b - gap} onChange={(t, tag) => onChange([t, b], t, tag)} className={`${grip} rounded-l-md`} style={{ left: a * scale - GRIP, width: GRIP }}>
        {line}
      </Handle>
      <Handle label={`${name} end`} value={b} min={a + gap} max={max} onChange={(t, tag) => onChange([a, t], t, tag)} className={`${grip} rounded-r-md`} style={{ left: b * scale, width: GRIP }}>
        {line}
      </Handle>
    </>
  );
}

export default function Trim({ fix, onClose, onSaved }: { fix?: Fix; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const { video, player, scale, seek } = useEditor();
  const { duration } = video;
  const { value, change, steps } = useHistory<Edits>({ trim: [0, duration], cuts: fix ? [fix.range] : [], draft: null });
  const [preview, setPreview] = useState(false);
  const { trim, cuts, draft } = value;
  const rows = draft ? [...cuts.slice(0, draft.index), draft.range, ...cuts.slice(draft.index + 1)] : cuts;
  const ready = !draft && (cuts.length > 0 || trim[0] > 0 || trim[1] < duration);

  const add = () => {
    const start = Math.min(player.current!.currentTime, duration - SHORTEST);
    change((v) => ({ ...v, draft: { index: v.cuts.length, range: [start, Math.min(duration, start + NEW_CUT / scale)] } }));
  };
  const open = (index: number) => {
    setPreview(false);
    change((v) => ({ ...v, draft: { index, range: v.cuts[index] } }));
    seek(cuts[index][0]);
  };
  const move = (range: Range, t: number, tag: string | null = null) => {
    change((v) => ({ ...v, draft: { ...v.draft!, range } }), tag);
    seek(t);
  };
  const confirm = () => change((v) => ({ ...v, cuts: rows, draft: null }));
  const cancel = () => change((v) => ({ ...v, draft: null }));
  const watch = () => {
    setPreview(!preview);
    if (preview) return player.current?.pause();
    const to = skipTo(player.current!.currentTime, trim, cuts);
    seek(to < trim[1] ? to : skipTo(trim[0], trim, cuts));
    player.current?.play().catch(() => {});
  };

  return (
    <>
      <SaveEdit ready={ready} action={fix && "Trim"} change={() => ({ trim, cuts })} onClose={onClose} onSaved={onSaved} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      {preview && <Skipping trim={trim} cuts={cuts} />}
      <Panel
        top={
          <>
            <button type="button" disabled={Boolean(draft) || preview} onClick={add} className={secondary}>
              <Icon name="add" />
              New cut
            </button>
            <button type="button" disabled={Boolean(draft)} onClick={watch} className={secondary}>
              {preview ? "Edit" : "Preview"}
            </button>
          </>
        }
      >
        {fix && <ClaimNote fix={fix} />}
        {rows.map((cut, i) => {
          const editing = draft?.index === i;
          return (
            <div key={i} className={`flex h-14 items-center gap-1 border-l-4 pr-5 pl-6 ${editing ? "border-l-[#ff4e45] bg-hover" : "border-l-transparent"}`}>
              <span className="flex-1">Cut {i + 1}</span>
              {editing ? (
                <>
                  <ClockInput label="Cut start" value={cut[0]} max={cut[1] - SHORTEST} onChange={(t) => move([t, cut[1]], t)} />
                  -
                  <ClockInput label="Cut end" value={cut[1]} min={cut[0] + SHORTEST} max={duration} onChange={(t) => move([cut[0], t], t)} />
                  <button type="button" aria-label="Save cut" onClick={confirm} className={`${round} ml-2`}>
                    <Icon name="check" />
                  </button>
                  <button type="button" aria-label="Discard cut" onClick={cancel} className={round}>
                    <Icon name="close" />
                  </button>
                </>
              ) : (
                <>
                  <button type="button" aria-label={`Edit cut ${i + 1}`} disabled={Boolean(draft)} onClick={() => open(i)} className={round}>
                    <Icon name="edit" />
                  </button>
                  <button type="button" aria-label={`Delete cut ${i + 1}`} disabled={Boolean(draft)} onClick={() => change((v) => ({ ...v, cuts: v.cuts.filter((_, k) => k !== i) }))} className={round}>
                    <Icon name="trash" />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </Panel>
      <Slot name="cover">
        <span className="absolute inset-y-0 left-0 bg-(--surface)" style={{ width: trim[0] * scale }} />
        <span className="absolute inset-y-0 right-0 bg-(--surface)" style={{ left: trim[1] * scale }} />
        {cuts.map(
          ([a, b], i) =>
            draft?.index !== i && (
              <button
                key={i}
                type="button"
                aria-label={`Cut ${i + 1}`}
                disabled={Boolean(draft)}
                onClick={() => open(i)}
                className="pointer-events-auto absolute inset-y-0.5 rounded-sm border border-dashed border-white/60 bg-black/80"
                style={{ left: a * scale, width: (b - a) * scale }}
              />
            ),
        )}
        {!preview && (
          <Frame
            name="Trim"
            range={trim}
            max={duration}
            gap={MIN_LENGTH}
            colors="text-[#3ea6ff]"
            onChange={(range, t, tag) => {
              change((v) => ({ ...v, trim: range }), tag);
              seek(t);
            }}
          />
        )}
        {draft && (
          <>
            <span className="absolute inset-y-0 bg-[#ff4e45]/30" style={{ left: draft.range[0] * scale, width: (draft.range[1] - draft.range[0]) * scale }} />
            <Frame name="Cut" range={draft.range} max={duration} gap={SHORTEST} colors="text-[#ff4e45]" onChange={move} />
            <div className="pointer-events-auto absolute bottom-full flex rounded-t-lg bg-menu shadow-md" style={{ left: Math.min(draft.range[0] * scale, duration * scale - TOOLBAR) }}>
              <button type="button" aria-label="Save cut" onClick={confirm} className="grid h-9 w-[42px] place-items-center rounded-tl-lg hover:bg-hover">
                <Icon name="check" size={20} />
              </button>
              <button type="button" aria-label="Discard cut" onClick={cancel} className="grid h-9 w-[42px] place-items-center rounded-tr-lg hover:bg-hover">
                <Icon name="close" size={20} />
              </button>
            </div>
          </>
        )}
      </Slot>
    </>
  );
}
