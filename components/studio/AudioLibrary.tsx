"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { addDownload, setSaved } from "@/lib/actions/audio";
import type { AudioTrack } from "@/lib/audio";
import { formatDuration } from "@/lib/format";
import FilterBar, { type Filter, type FilterKind, passes } from "./FilterBar";
import usePages from "./Pager";
import StudioDialog from "./StudioDialog";
import { chip, primary, secondary, tab as tabStyle, tabs } from "./styles";

type Tab = "music" | "sfx" | "library";
type Shelf = "saved" | "downloaded";

const TABS: [Tab, string][] = [
  ["music", "Music"],
  ["sfx", "Sound effects"],
  ["library", "Your library"],
];
const SHELVES: [Shelf, string, string, string][] = [
  ["saved", "Saved", "No saved tracks yet", "Click the heart next to a track to find it here later."],
  ["downloaded", "Downloaded", "No downloaded tracks yet", "Tracks you download will show up here."],
];

const PLAY = "M8 5v14l11-7z";
const PAUSE = "M6 19h4V5H6v14zm8-14v14h4V5h-4z";
const PREVIOUS = "M6 6h2v12H6zm3.5 6l8.5 6V6z";
const NEXT = "M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z";
const DOWNLOAD = "M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z";
const HEART = "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

const round = "flex shrink-0 items-center justify-center rounded-full hover:bg-hover disabled:opacity-40 disabled:hover:bg-transparent";
const added = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const choices = (tracks: AudioTrack[], key: "genre" | "mood" | "category") => [...new Set(tracks.map((t) => t[key]).filter((v) => v !== null))].sort().map((v) => [v, v] as const);

function kindsFor(tab: Tab, tracks: AudioTrack[]): FilterKind<AudioTrack>[] {
  const title: FilterKind<AudioTrack> = { key: "title", label: "Track title", get: (t) => t.title };
  const duration: FilterKind<AudioTrack> = { key: "duration", label: "Duration (sec)", number: true, get: (t) => t.duration };
  if (tab === "sfx") return [title, { key: "category", label: "Category", options: choices(tracks, "category"), get: (t) => [t.category] }, duration];
  return [
    title,
    { key: "genre", label: "Genre", options: choices(tracks, "genre"), get: (t) => [t.genre] },
    { key: "mood", label: "Mood", options: choices(tracks, "mood"), get: (t) => [t.mood] },
    { key: "artist", label: "Artist name", get: (t) => t.artist ?? "" },
    {
      key: "vocals",
      label: "Vocals",
      options: [
        ["yes", "With vocals"],
        ["no", "Instrumental"],
      ],
      get: (t) => [t.kind === "music" && (t.vocals ? "yes" : "no")],
    },
    { key: "bpm", label: "BPM", number: true, get: (t) => t.bpm ?? NaN },
    duration,
    { key: "free", label: "Attribution not required", flag: true, not: "credit", get: (t) => !t.attribution },
    { key: "credit", label: "Attribution required", flag: true, not: "free", get: (t) => Boolean(t.attribution) },
  ];
}

function Svg({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Heart({ track, onSave, className }: { track: AudioTrack; onSave: (t: AudioTrack) => void; className: string }) {
  const label = track.saved ? "Remove from your library" : "Save to your library";
  return (
    <button type="button" onClick={() => onSave(track)} aria-label={label} title={label} className={`${round} ${className} ${track.saved ? "" : "text-muted"}`}>
      {track.saved ? <Svg d={HEART} size={20} /> : <Icon name="heart" size={20} />}
    </button>
  );
}

const licenseName = (t: AudioTrack) => (t.attribution ? "Creative Commons Attribution 4.0 license" : "YouTube Audio Library License");

function Terms({ track }: { track: AudioTrack }) {
  if (!track.attribution) return <p className="text-sm">You can use this audio track in any of your videos, including videos that you monetize. No attribution is required.</p>;
  return (
    <>
      <p className="text-sm">You&apos;re free to use this song in any of your videos, but you must include the following in your video description:</p>
      <p className="mt-3 rounded-lg bg-chip p-3 text-xs break-words whitespace-pre-wrap">{track.attribution}</p>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(track.attribution!);
          toast("Copied to clipboard");
        }}
        className={`${secondary} mt-3`}
      >
        Copy
      </button>
    </>
  );
}

function License({ track }: { track: AudioTrack }) {
  const id = `license-${track.id}`;
  return (
    <>
      <button type="button" popoverTarget={id} aria-label={licenseName(track)} title={licenseName(track)} style={{ anchorName: `--${id}` }} className={`${round} size-8 text-muted`}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          {track.attribution ? (
            <>
              <circle cx="12" cy="12" r="10" />
              <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Roboto, Arial, sans-serif">
                cc
              </text>
            </>
          ) : (
            <>
              <rect x="2" y="5" width="20" height="14" rx="4" />
              <path d="M10 9v6l5-3z" fill="currentColor" stroke="none" />
            </>
          )}
        </svg>
      </button>
      <div
        id={id}
        popover="auto"
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-left", positionTryFallbacks: "flip-block" }}
        className="m-0 my-1 w-[360px] rounded-xl bg-menu p-4 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        <Terms track={track} />
      </div>
    </>
  );
}

type PlayerProps = {
  track: AudioTrack;
  audio: React.RefObject<HTMLAudioElement | null>;
  paused: boolean;
  onPaused: (paused: boolean) => void;
  onToggle: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onSave: (t: AudioTrack) => void;
  onDownload: () => void;
  onClose: () => void;
};

function Player({ track, audio, paused, onPaused, onToggle, onPrevious, onNext, onSave, onDownload, onClose }: PlayerProps) {
  const [time, setTime] = useState(0);
  return (
    <div role="region" aria-label="Audio player" className="fixed right-0 bottom-0 left-0 z-20 flex h-16 items-center gap-4 border-t border-studio-border bg-studio-card px-4 max-sm:gap-1 mini:left-18 lg:left-[255px]">
      <audio ref={audio} src={track.url} autoPlay onPlay={() => onPaused(false)} onPause={() => onPaused(true)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />
      <div className="flex shrink-0">
        <button type="button" disabled={!onPrevious} onClick={onPrevious} aria-label="Previous track" title="Previous track" className={`${round} size-10`}>
          <Svg d={PREVIOUS} />
        </button>
        <button type="button" onClick={onToggle} aria-label={paused ? "Play" : "Pause"} className={`${round} size-10`}>
          <Svg d={paused ? PLAY : PAUSE} />
        </button>
        <button type="button" disabled={!onNext} onClick={onNext} aria-label="Next track" title="Next track" className={`${round} size-10`}>
          <Svg d={NEXT} />
        </button>
      </div>
      <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
        <p className="truncate text-sm font-medium">{track.title}</p>
        <p className="truncate text-xs text-muted">{track.artist ?? track.category}</p>
      </div>
      <span className="shrink-0 text-xs text-muted tabular-nums max-sm:hidden">{formatDuration(time)}</span>
      <input
        type="range"
        min={0}
        max={track.duration}
        step={0.1}
        value={Math.min(time, track.duration)}
        onChange={(e) => {
          setTime(Number(e.target.value));
          audio.current!.currentTime = Number(e.target.value);
        }}
        aria-label="Seek"
        className="h-1 min-w-0 flex-1 accent-text max-sm:absolute max-sm:inset-x-0 max-sm:top-0"
      />
      <span className="shrink-0 text-xs text-muted tabular-nums max-sm:hidden">{formatDuration(track.duration)}</span>
      <div className="flex shrink-0">
        <Heart track={track} onSave={onSave} className="size-10" />
        <button type="button" onClick={onDownload} aria-label="Download" title="Download" className={`${round} size-10 text-muted`}>
          <Svg d={DOWNLOAD} size={20} />
        </button>
        <button type="button" onClick={onClose} aria-label="Close player" className={`${round} size-10 text-muted`}>
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}

export default function AudioLibrary({ tracks: initial }: { tracks: AudioTrack[] }) {
  const [tracks, setTracks] = useState(initial);
  const [tab, setTab] = useState<Tab>("music");
  const [shelf, setShelf] = useState<Shelf>("saved");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filter[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [paused, setPaused] = useState(true);
  const [asking, setAsking] = useState<AudioTrack | null>(null);
  const audio = useRef<HTMLAudioElement>(null);

  const kinds = kindsFor(tab, tracks);
  const listed = tab === "library" ? tracks.filter((t) => t[shelf]).sort((a, b) => b[shelf]! - a[shelf]!) : tracks.filter((t) => t.kind === tab);
  const q = query.trim().toLowerCase();
  const shown = listed.filter((t) => [t.title, t.artist, t.genre, t.mood, t.category].some((v) => v?.toLowerCase().includes(q)) && passes(t, kinds, filters));
  const pages = usePages(shown);
  const music = tab !== "sfx";
  const current = tracks.find((t) => t.id === playing);
  const at = queue.indexOf(playing!);
  const [, , nothing, hint] = SHELVES.find(([key]) => key === shelf)!;
  const bare = tab === "library" && !listed.length;

  const mark = (id: string, change: Partial<AudioTrack>) => setTracks((all) => all.map((t) => (t.id === id ? { ...t, ...change } : t)));
  const toggle = (t: AudioTrack) => {
    if (t.id !== playing) {
      setQueue(shown.map((x) => x.id));
      setPlaying(t.id);
    } else if (paused) audio.current?.play().catch(() => {});
    else audio.current?.pause();
  };
  const save = async (t: AudioTrack) => {
    mark(t.id, { saved: t.saved ? null : Date.now() });
    await setSaved(t.id, !t.saved);
    toast(t.saved ? "Removed from your library" : "Saved to your library");
  };
  const step = (by: number) => (queue[at + by] ? () => setPlaying(queue[at + by]) : undefined);

  return (
    <div className={current ? "pb-20" : ""}>
      <div role="tablist" className={`${tabs} mt-4`}>
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              setFilters([]);
            }}
            className={tabStyle(tab === key)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "library" && (
        <div role="tablist" className="flex gap-3 pt-4 pb-1">
          {SHELVES.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={shelf === key} onClick={() => setShelf(key)} className={chip(shelf === key)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <FilterBar kinds={kinds} filters={filters} onChange={setFilters} search={{ text: query, placeholder: "Search or filter library", onChange: setQuery }} />
      {shown.length ? (
        <>
          <div className="-mx-8 overflow-x-auto border-t border-studio-border">
            <table className="w-full min-w-[960px] border-collapse text-left text-sm">
              <thead>
                <tr className="h-12 border-b border-studio-border text-xs text-muted">
                  <th className="w-20" />
                  <th className="font-medium">Track title</th>
                  <th className="w-44 font-medium">{music ? "Genre" : "Category"}</th>
                  {music && <th className="w-32 font-medium">Mood</th>}
                  {music && <th className="w-40 font-medium">Artist name</th>}
                  <th className="w-32 font-medium">Duration</th>
                  {music && <th className="w-28 font-medium">License type</th>}
                  <th className="w-24 font-medium">Added</th>
                  <th className="w-36" />
                </tr>
              </thead>
              <tbody>
                {pages.shown.map((t) => {
                  const on = playing === t.id;
                  return (
                    <tr key={t.id} className={`group h-14 border-b border-studio-border hover:bg-chip/50 ${on ? "bg-chip" : ""}`}>
                      <td className="pl-6">
                        <button type="button" onClick={() => toggle(t)} aria-label={`${on && !paused ? "Pause" : "Play"} ${t.title}`} className={`${round} size-9`}>
                          <Svg d={on && !paused ? PAUSE : PLAY} />
                        </button>
                      </td>
                      <td className={on ? "font-medium" : ""}>{t.title}</td>
                      <td>{t.genre ?? t.category}</td>
                      {music && <td>{t.mood ?? "–"}</td>}
                      {music && <td>{t.artist ?? "–"}</td>}
                      <td>
                        <span className="flex items-center gap-2 tabular-nums">
                          <span className="w-9">{formatDuration(t.duration)}</span>
                          <Heart track={t} onSave={save} className="size-9" />
                        </span>
                      </td>
                      {music && (
                        <td>
                          <License track={t} />
                        </td>
                      )}
                      <td>{added(t.addedAt)}</td>
                      <td className="pr-8 text-right">
                        <button type="button" onClick={() => setAsking(t)} className={`${secondary} opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}>
                          Download
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages.pager}
        </>
      ) : (
        <div className="-mx-8 flex flex-col items-center border-t border-studio-border px-8 py-24 text-center">
          <Icon name="audioLibrary" size={96} className="text-muted" />
          <p className="mt-6 text-base">{bare ? nothing : "No results found"}</p>
          <p className="mt-1 text-sm text-muted">{bare ? hint : "Try different keywords or remove filters."}</p>
        </div>
      )}
      {current && (
        <Player
          key={current.id}
          track={current}
          audio={audio}
          paused={paused}
          onPaused={setPaused}
          onToggle={() => toggle(current)}
          onPrevious={step(-1)}
          onNext={step(1)}
          onSave={save}
          onDownload={() => setAsking(current)}
          onClose={() => setPlaying(null)}
        />
      )}
      {asking && (
        <StudioDialog
          title="Download track"
          width={480}
          onClose={() => setAsking(null)}
          actions={
            <>
              <button type="button" onClick={() => setAsking(null)} className={secondary}>
                Cancel
              </button>
              <a
                href={`${asking.url}?download=1`}
                download
                onClick={() => {
                  setAsking(null);
                  mark(asking.id, { downloaded: Date.now() });
                  void addDownload(asking.id);
                }}
                className={primary}
              >
                Download
              </a>
            </>
          }
        >
          <p className="font-medium">{asking.title}</p>
          <p className="mt-0.5 text-sm text-muted">{[asking.artist ?? asking.category, formatDuration(asking.duration)].join(" • ")}</p>
          <h3 className="mt-5 mb-1 text-sm font-medium">{licenseName(asking)}</h3>
          <Terms track={asking} />
        </StudioDialog>
      )}
    </div>
  );
}
