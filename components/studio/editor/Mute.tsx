"use client";

import { useEffect } from "react";
import type { EditState, Fix, Range } from "@/lib/editTypes";
import ClockInput from "./ClockInput";
import { Slot, useEditor, useTime } from "./context";
import { NoteIcon, RadioDot } from "./icons";
import SaveEdit from "./SaveEdit";
import { Bar, ClaimNote, Claimed, Lane, Sound } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

const SHORTEST = 0.5;

export default function Mute({ fix, onClose, onSaved }: { fix: Fix; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const { video, seek, setVolume } = useEditor();
  const { duration } = video;
  const { value: range, change, steps } = useHistory<Range>(fix.range);
  const [start, end] = range;
  const time = useTime();
  const silent = time >= start && time < end;
  useEffect(() => {
    setVolume(silent ? 0 : 1);
    return () => setVolume(1);
  }, [setVolume, silent]);
  const move = (next: Range, t: number, tag: string | null = null) => {
    change(() => next, tag);
    seek(t);
  };

  return (
    <>
      <SaveEdit ready action="Mute" change={() => ({ songs: [], mute: range })} onClose={onClose} onSaved={onSaved} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Slot name="panel">
        <ClaimNote fix={fix} />
        <div className="flex gap-4 px-6 py-5">
          <RadioDot on />
          <div>
            <p className="font-medium">Mute all sound in the claimed segments</p>
            <p className="mt-1 text-muted">Mutes all audio during the part of the video with claimed audio.</p>
            <div className="mt-4 flex items-center gap-2">
              <ClockInput label="Mute start" value={start} max={end - SHORTEST} onChange={(t) => move([t, end], t)} />
              –
              <ClockInput label="Mute end" value={end} min={start + SHORTEST} max={duration} onChange={(t) => move([start, t], t)} />
            </div>
          </div>
        </div>
      </Slot>
      <Slot name="lanes">
        <Lane icon={<NoteIcon />} active rows={2}>
          <Claimed range={fix.range} />
          <Sound />
          <Bar name="Muted" range={range} row={1} selected limits={[0, duration]} least={SHORTEST} onPick={() => {}} onChange={(next, tag, part) => move(next, part === "end" ? next[1] : next[0], tag)}>
            <span className="font-medium">Muted</span>
          </Bar>
        </Lane>
      </Slot>
    </>
  );
}
