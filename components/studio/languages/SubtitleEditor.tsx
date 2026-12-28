"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { loadCues, saveCues } from "@/lib/actions/subtitles";
import { type Cue, parseCues, timeText } from "@/lib/cues";
import ClockInput from "../editor/ClockInput";
import { Panel, Slot, useEditor, useTime } from "../editor/context";
import Editor from "../editor/Editor";
import { Bar, Lane } from "../editor/Timeline";
import { UndoRedo, useHistory } from "../editor/useHistory";
import { input, primary, secondary } from "../styles";

export type SubtitleFile = { text: string; timed: boolean };
type Track = NonNullable<Awaited<ReturnType<typeof loadCues>>>;
type Line = Cue & { id: string; original?: string };

const LEAST = 0.2;
const toLine = (cue: Cue, original?: string): Line => ({ ...cue, id: crypto.randomUUID(), original });
const covers = (cue: Cue, t: number) => t >= cue.start && t < cue.end;
const middle = (cue: Cue) => (cue.start + cue.end) / 2;

function firstLines({ own, cues, source, video }: Track, file: SubtitleFile | null) {
  const mine = !file ? cues : file.timed ? parseCues(file.text) : timeText(file.text, source, video.duration);
  if (own) return mine.map((c) => toLine(c));
  const missing = source.filter((s) => !mine.some((c) => covers(c, middle(s)) || covers(s, middle(c))));
  return [...mine.map((c) => toLine(c, source.find((s) => covers(s, middle(c)))?.text)), ...missing.map((s) => toLine({ ...s, text: "" }, s.text))].sort((a, b) => a.start - b.start);
}

function Now({ lines, onChange }: { lines: Line[]; onChange: (id: string | null) => void }) {
  const time = useTime();
  const now = lines.find((l) => covers(l, time));
  const id = now?.id ?? null;
  useEffect(() => onChange(id), [id, onChange]);
  if (!now?.text) return null;
  return (
    <Slot name="stage">
      <p className="absolute inset-x-0 bottom-14 mx-auto w-fit max-w-[90%] rounded bg-black/75 px-2 py-0.5 text-center text-base whitespace-pre-line text-white">{now.text}</p>
    </Slot>
  );
}

function Lines({ track, file, onClose }: { track: Track; file: SubtitleFile | null; onClose: () => void }) {
  const { video, player, playing, seek } = useEditor();
  const [initial] = useState(() => firstLines(track, file));
  const { value: lines, change, steps } = useHistory(initial);
  const [now, setNow] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const filled = lines.some((l) => l.text.trim());
  const changed = filled && (steps.undo || Boolean(file));

  useEffect(() => {
    if (playing && now) document.getElementById(now)?.scrollIntoView({ block: "nearest" });
  }, [playing, now]);

  const limits = (i: number): [number, number] => [Math.min(lines[i - 1]?.end ?? 0, lines[i].start), Math.max(lines[i + 1]?.start ?? video.duration, lines[i].end)];
  const update = (id: string, patch: Partial<Line>, tag: string) => change((list) => list.map((l) => (l.id === id ? { ...l, ...patch } : l)), tag);
  const focus = (id: string) => document.getElementById(id)?.querySelector("textarea")?.focus();
  const pick = (line: Line) => {
    setPicked(line.id);
    if (!covers(line, player.current!.currentTime)) seek(line.start);
  };
  const add = (after?: Line) => {
    const time = player.current!.currentTime;
    const end = after && time > after.start + LEAST && time < video.duration ? time : after?.end;
    const under = lines.findLast((l) => l.start <= time);
    const start = end ?? (under && under.end > time ? under.end : time);
    const next = lines.find((l) => l.start >= start && l !== after);
    const line = toLine({ start, end: Math.min(start + 2, next?.start ?? video.duration, video.duration), text: "" });
    if (line.end - line.start < LEAST) return toast("There's no room for another subtitle here");
    change((list) => [...list.map((l) => (l === after ? { ...l, end: start } : l)), line].sort((a, b) => a.start - b.start));
    setPicked(line.id);
    requestAnimationFrame(() => focus(line.id));
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const command = e.metaKey || e.ctrlKey;
    const to = (line: Line | undefined) => line && focus(line.id);
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      if (command) document.execCommand("insertText", false, "\n");
      else if (lines[i + 1]) to(lines[i + 1]);
      else add(lines[i]);
    } else if (command && e.key === "ArrowDown") to(lines[i + 1]);
    else if (command && e.key === "ArrowUp") to(lines[i - 1]);
    else if (command && e.key === "ArrowLeft") seek(player.current!.currentTime - 1);
    else if (command && e.key === "ArrowRight") seek(player.current!.currentTime + 1);
    else if (command && e.key === " ") {
      if (playing) player.current!.pause();
      else player.current!.play().catch(() => {});
    } else return;
    e.preventDefault();
  };
  const save = async (draft: boolean) => {
    setSaving(true);
    const cues = lines.map(({ start, end, text }) => ({ start, end, text }));
    const result = await saveCues(video.id, track.lang, cues, draft).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    if ("error" in result) return toast(result.error ?? "Couldn't save");
    toast(draft ? "Draft saved" : `${track.name} subtitles published`);
    onClose();
  };

  return (
    <>
      <Slot name="actions">
        <button type="button" onClick={onClose} className={secondary}>
          Discard changes
        </button>
        <button type="button" disabled={!changed || saving} onClick={() => save(true)} className={secondary}>
          Save draft
        </button>
        <button type="button" disabled={saving || !(changed || (filled && (track.draft || track.auto)))} onClick={() => save(false)} className={primary}>
          Publish
        </button>
      </Slot>
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Now lines={lines} onChange={setNow} />
      <Panel
        top={
          <button type="button" onClick={() => add()} className={secondary}>
            <Icon name="add" />
            Subtitle
          </button>
        }
      >
        {!lines.length && <p className="px-5 py-3 text-muted">Play the video and add a subtitle where someone speaks. Press Enter for the next one.</p>}
        <ol>
          {lines.map((l, i) => (
            <li key={l.id} id={l.id} className={`flex gap-3 border-b border-studio-border px-5 py-3 [contain-intrinsic-size:auto_90px] [content-visibility:auto] ${now === l.id ? "bg-chip/60" : ""}`}>
              <div className="min-w-0 flex-1">
                {l.original && <p className="mb-1.5 text-xs whitespace-pre-line text-muted">{l.original}</p>}
                <textarea
                  aria-label={`Subtitle ${i + 1}`}
                  rows={2}
                  maxLength={500}
                  value={l.text}
                  onFocus={() => pick(l)}
                  onKeyDown={(e) => onKey(e, i)}
                  onChange={(e) => update(l.id, { text: e.target.value }, `${l.id}:text`)}
                  className={`${input} block field-sizing-content min-h-[62px] w-full resize-none px-3 py-2`}
                />
              </div>
              <div className="flex shrink-0 flex-col gap-0.5">
                <ClockInput label={`Start of subtitle ${i + 1}`} value={l.start} min={limits(i)[0]} max={l.end - LEAST} onChange={(start) => update(l.id, { start }, `${l.id}:start`)} />
                <ClockInput label={`End of subtitle ${i + 1}`} value={l.end} min={l.start + LEAST} max={limits(i)[1]} onChange={(end) => update(l.id, { end }, `${l.id}:end`)} />
              </div>
              <button type="button" aria-label={`Delete subtitle ${i + 1}`} title="Delete" onClick={() => change((list) => list.filter((x) => x.id !== l.id))} className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ol>
      </Panel>
      <Slot name="lanes">
        <Lane icon={<Icon name="subtitles" />} active>
          {lines.map((l, i) => (
            <Bar key={l.id} name={`Subtitle ${i + 1}`} range={[l.start, l.end]} selected={picked === l.id} limits={limits(i)} least={LEAST} onPick={() => pick(l)} onChange={([start, end], tag) => update(l.id, { start, end }, tag)}>
              {l.text || l.original}
            </Bar>
          ))}
        </Lane>
      </Slot>
    </>
  );
}

export default function SubtitleEditor({ videoId, lang, file = null, onClose }: { videoId: string; lang: string; file?: SubtitleFile | null; onClose: () => void }) {
  const [track, setTrack] = useState<Track | null>(null);
  useEffect(() => {
    loadCues(videoId, lang).then(setTrack, () => toast("Couldn't load the subtitles"));
  }, [videoId, lang]);
  if (!track) return <div className="fixed inset-0 z-[2200] bg-scrim" onClick={onClose} />;
  return (
    <Editor video={track.video} title={`${track.name} subtitles`} dialog={{ icon: <Icon name="subtitles" />, onClose }}>
      <Lines track={track} file={file} onClose={onClose} />
    </Editor>
  );
}
