"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { loadTracks } from "@/lib/actions/audio";
import type { AudioTrack } from "@/lib/audio";
import { type EditState, type Fix, louder, lower, MAX_SONGS, type Range, type Song } from "@/lib/editTypes";
import { formatDuration } from "@/lib/format";
import { tab } from "../styles";
import { Slot, useEditor, useTime } from "./context";
import { MixIcon, NoteIcon, RoundPauseIcon, RoundPlayIcon } from "./icons";
import Popup from "./Popup";
import SaveEdit from "./SaveEdit";
import { Bar, ClaimNote, Claimed, Lane, type Part, ROW, Sound, Wave } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

type Item = Song & { id: string };

const SHORTEST = 0.5;
const playingAt = (song: Song, t: number) => t >= song.start && t < song.start + song.length;

function Heard({ song, url }: { song: Song; url: string }) {
  const { player, playing } = useEditor();
  const on = playingAt(song, useTime()) && playing;
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const [el, video] = [audio.current!, player.current!];
    el.volume = louder(song.mix);
    el.muted = video.muted;
    if (!on) return el.pause();
    const at = song.from + video.currentTime - song.start;
    if (Math.abs(el.currentTime - at) > 0.25) el.currentTime = at;
    if (el.paused) el.play().catch(() => {});
  });
  return <audio ref={audio} src={url} preload="auto" />;
}

function Volume({ songs, mute }: { songs: Song[]; mute?: Range }) {
  const { setVolume } = useEditor();
  const time = useTime();
  const level = songs.filter((s) => playingAt(s, time)).reduce((low, s) => Math.min(low, lower(s.mix)), mute && time >= mute[0] && time < mute[1] ? 0 : 1);
  useEffect(() => {
    setVolume(level);
    return () => setVolume(1);
  }, [setVolume, level]);
  return null;
}

function Mix({ id, value, onChange }: { id: string; value: number; onChange: (mix: number) => void }) {
  const name = `mix-${id}`;
  return (
    <>
      <button type="button" aria-label="Adjust volume mix level" title="Adjust volume mix level" popoverTarget={name} onPointerDown={(e) => e.stopPropagation()} style={{ anchorName: `--${name}` }} className="grid size-6 place-items-center">
        <MixIcon size={18} />
      </button>
      <div
        id={name}
        popover="auto"
        role="dialog"
        aria-label="Volume mix level"
        onPointerDown={(e) => e.stopPropagation()}
        style={{ positionAnchor: `--${name}`, positionArea: "top", positionTryFallbacks: "flip-block, flip-inline" }}
        className="m-0 my-1 w-72 rounded-xl bg-menu p-4 text-sm text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        <span className="flex justify-between font-medium">
          Mix level <span className="tabular-nums">{Math.round(value * 100)}%</span>
        </span>
        <input aria-label="Mix level" type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-3 w-full accent-text" />
        <span className="mt-1 flex justify-between text-xs text-muted">
          <span>Original audio</span>
          <span>Added track</span>
        </span>
      </div>
    </>
  );
}

export default function Songs({ fix, onClose, onSaved }: { fix?: Fix; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const { video, player, playing, from, scale, seek } = useEditor();
  const { duration } = video;
  const { value: songs, change, steps } = useHistory<Item[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [saved, setSaved] = useState(false);
  const [query, setQuery] = useState("");
  const [sample, setSample] = useState<string | null>(null);
  const trackOf = (song: Song) => tracks.find((t) => t.id === song.track)!;

  useEffect(() => {
    loadTracks().then(setTracks, () => {});
  }, []);

  const q = query.trim().toLowerCase();
  const shown = tracks.filter((t) => (saved ? t.saved : t.kind === "music") && [t.title, t.artist, t.genre, t.mood].some((v) => v?.toLowerCase().includes(q)));

  const add = (track: AudioTrack) => {
    const at = fix ? songs.reduce((t, s) => Math.max(t, s.start + s.length), fix.range[0]) : player.current!.currentTime;
    const start = duration - at < 1 ? 0 : at;
    const end = fix && start < fix.range[1] ? fix.range[1] : duration;
    const song: Item = { id: crypto.randomUUID(), track: track.id, start, from: 0, length: Math.min(track.duration, end - start), mix: fix ? 1 : 0.5 };
    change((list) => [...list, song]);
    setOpen(song.id);
    setSample(null);
  };
  const remove = (gone: (song: Item) => boolean) => change((list) => list.filter((s) => !gone(s)));
  const move = (song: Item, [start, end]: Range, tag: string, part: Part) => {
    const skipped = part === "start" ? start - song.start : 0;
    change((list) => list.map((s) => (s.id === song.id ? { ...s, start, from: s.from + skipped, length: end - start } : s)), tag);
    seek(part === "end" ? end : start);
  };

  return (
    <>
      <SaveEdit ready={songs.length > 0} change={() => ({ songs, mute: fix?.range })} onClose={onClose} onSaved={onSaved} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Slot name="panel">
        {fix && <ClaimNote fix={fix} />}
        <div className="flex h-12 shrink-0 items-center gap-10 border-b border-studio-border px-6">
          {["Music", "Saved"].map((name, i) => (
            <button key={name} type="button" role="tab" aria-selected={saved === Boolean(i)} onClick={() => setSaved(Boolean(i))} className={tab(saved === Boolean(i))}>
              {name}
            </button>
          ))}
          <span className="flex-1" />
          <a href="/studio/music" target="_blank" className="font-medium hover:underline">
            Audio library
          </a>
        </div>
        <label className="flex h-12 shrink-0 items-center gap-[18px] border-b border-studio-border px-6">
          <Icon name="filterList" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search or filter library" className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
        </label>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {shown.map((t) => {
            const [added, on] = [songs.some((s) => s.track === t.id), sample === t.id && !playing];
            return (
              <li key={t.id} className="group flex h-[51px] items-center border-b border-studio-border px-6 hover:bg-hover">
                <button
                  type="button"
                  aria-label={`${on ? "Pause" : "Play"} ${t.title}`}
                  onClick={() => {
                    player.current?.pause();
                    setSample(on ? null : t.id);
                  }}
                >
                  {on ? <RoundPauseIcon /> : <RoundPlayIcon />}
                </button>
                <span className="ml-[18px] min-w-0 flex-1 truncate font-medium">{t.title}</span>
                <button
                  type="button"
                  disabled={!added && songs.length >= MAX_SONGS}
                  onClick={() => (added ? remove((s) => s.track === t.id) : add(t))}
                  className={`h-9 rounded-full px-4 font-medium hover:bg-hover focus-visible:opacity-100 disabled:text-muted ${added ? "" : "opacity-0 group-hover:opacity-100"}`}
                >
                  {added ? "Remove" : "Add"}
                </button>
                <span className="ml-3 text-right tabular-nums">{formatDuration(t.duration)}</span>
                <span title={t.attribution ? "Attribution required" : "No attribution required"} className="ml-6 grid h-4 w-6 place-items-center rounded-[4px] border-2 border-current text-[9px] leading-none font-bold text-muted">
                  {t.attribution ? "CC" : <span className="ml-px border-y-[3px] border-l-[5px] border-y-transparent border-l-current" />}
                </span>
              </li>
            );
          })}
        </ul>
        {sample && !playing && <audio autoPlay src={`/media/audio/${sample}`} onEnded={() => setSample(null)} />}
      </Slot>
      {songs.map((s) => (
        <Heard key={s.id} song={s} url={trackOf(s).url} />
      ))}
      <Volume songs={songs} mute={fix?.range} />
      <Slot name="lanes">
        <Lane icon={<NoteIcon />} active rows={songs.length + 1}>
          {fix && <Claimed range={fix.range} />}
          <Sound />
          {songs.map((s, i) => {
            const { title, duration: full } = trackOf(s);
            const begin = s.start - s.from;
            return (
              <Fragment key={s.id}>
                <span className="absolute inset-x-0 h-6 overflow-hidden text-[#909090]" style={{ top: 12 + (i + 1) * ROW }}>
                  <Wave src={`/api/studio/wave?track=${s.track}`} className="absolute inset-y-0 h-full" style={{ left: (begin - from) * scale, width: full * scale }} />
                </span>
                <Bar
                  name={title}
                  range={[s.start, s.start + s.length]}
                  row={i + 1}
                  selected={s.id === open}
                  limits={[0, duration]}
                  reach={[Math.max(0, begin), Math.min(duration, begin + full)]}
                  least={SHORTEST}
                  tools={
                    <>
                      <Mix id={s.id} value={s.mix} onChange={(mix) => change((list) => list.map((x) => (x.id === s.id ? { ...x, mix } : x)), `${s.id}mix`)} />
                      <Popup label="Track options" className="grid size-6 place-items-center" choices={[{ text: "Remove", onPick: () => remove((x) => x.id === s.id) }]}>
                        <Icon name="more" size={18} />
                      </Popup>
                    </>
                  }
                  onPick={() => setOpen(s.id)}
                  onChange={(range, tag, part) => move(s, range, tag, part)}
                >
                  <span className="font-medium">{title}</span>
                </Bar>
              </Fragment>
            );
          })}
        </Lane>
      </Slot>
    </>
  );
}
