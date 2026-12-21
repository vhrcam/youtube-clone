"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { type Cue, loadCues, saveCues } from "@/lib/actions/subtitles";
import { EditorShell, parseClock, PlayButton, useHls } from "./EditorParts";

type Track = NonNullable<Awaited<ReturnType<typeof loadCues>>>;

const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

function TimeInput({ value, label, onChange }: { value: number; label: string; onChange: (n: number) => void }) {
  const [text, setText] = useState(fmt(value));
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(fmt(value));
  }
  return (
    <input
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const n = parseClock(text);
        if (n == null) setText(fmt(value));
        else onChange(n);
      }}
      className="h-8 w-full rounded-sm border border-studio-border bg-transparent px-2 text-[13px] tabular-nums outline-none focus:border-blue"
    />
  );
}

function Preview({ src, videoRef, onTime, caption }: { src: string; videoRef: React.RefObject<HTMLVideoElement | null>; onTime: (t: number) => void; caption: string | null }) {
  const [playing, setPlaying] = useState(false);
  useHls(videoRef, src, 0);
  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded bg-black">
        <video ref={videoRef} className="size-full" onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        {caption && (
          <p className="absolute inset-x-0 bottom-6 mx-auto w-fit max-w-[90%] rounded bg-black/75 px-2 py-0.5 text-center text-[15px] whitespace-pre-line text-white">{caption}</p>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <PlayButton videoRef={videoRef} playing={playing} />
      </div>
    </div>
  );
}

export default function SubtitleEditor({ videoId, lang, onClose, onSaved }: { videoId: string; lang: string; onClose: () => void; onSaved: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [time, setTime] = useState(0);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    loadCues(videoId, lang).then((t) => {
      if (!t) return toast("These subtitles aren't available");
      setTrack(t);
      setCues(t.cues);
      setDirty(t.auto);
    });
  }, [videoId, lang]);

  const change = (i: number, patch: Partial<Cue>) => {
    setCues((list) => list.map((c, j) => (j === i ? { ...c, ...patch } : c)));
    setDirty(true);
  };
  const seek = (t: number) => {
    if (video.current) video.current.currentTime = t;
  };
  const add = () => {
    const start = Math.min(time, Math.max(0, (track?.duration ?? 0) - 1));
    setCues((list) => [...list, { start, end: Math.min(start + 2, track?.duration ?? start + 2), text: "" }].sort((a, b) => a.start - b.start));
    setDirty(true);
  };
  const save = async () => {
    setSaving(true);
    const res = await saveCues(videoId, lang, cues);
    setSaving(false);
    if ("error" in res) return toast(res.error ?? "Couldn't save");
    toast(`Published ${res.count} subtitles`);
    onSaved();
  };

  const current = cues.find((c) => time >= c.start && time < c.end) ?? null;
  const title = track ? `${track.auto ? "Duplicate and edit" : "Edit"}: ${track.auto ? track.label.replace(" (auto-generated)", "") : track.label}` : "Subtitles";

  return (
    <EditorShell title={title} dirty={dirty} saving={saving} onSave={save} onClose={onClose}>
      <div className="flex min-w-0 flex-1 flex-col border-r border-studio-border">
        <div className="flex h-14 shrink-0 items-center justify-between px-6">
          <p className="text-[13px] text-muted">{track ? `${cues.length} subtitles` : "Loading…"}</p>
          <button onClick={add} disabled={!track} className="flex h-9 items-center gap-1 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            <Icon name="add" size={20} />
            Caption
          </button>
        </div>
        <ol className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          {cues.map((c, i) => (
            <li key={i} className={`flex items-start gap-3 rounded border-b border-studio-border px-2 py-3 ${current === c ? "bg-hover" : ""}`}>
              <textarea
                value={c.text}
                rows={2}
                aria-label={`Subtitle ${i + 1}`}
                onFocus={() => seek(c.start)}
                onChange={(e) => change(i, { text: e.target.value })}
                className="min-w-0 flex-1 resize-none rounded-sm border border-studio-border bg-transparent px-2 py-1.5 text-[13px] outline-none focus:border-blue"
              />
              <div className="flex w-24 shrink-0 flex-col gap-1">
                <TimeInput value={c.start} label={`Start of subtitle ${i + 1}`} onChange={(n) => change(i, { start: n })} />
                <TimeInput value={c.end} label={`End of subtitle ${i + 1}`} onChange={(n) => change(i, { end: n })} />
              </div>
              <button
                aria-label={`Delete subtitle ${i + 1}`}
                onClick={() => {
                  setCues((list) => list.filter((_, j) => j !== i));
                  setDirty(true);
                }}
                className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-hover"
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="w-[480px] shrink-0 p-6">{track && <Preview src={track.hls} videoRef={video} onTime={setTime} caption={current?.text ?? null} />}</div>
    </EditorShell>
  );
}
