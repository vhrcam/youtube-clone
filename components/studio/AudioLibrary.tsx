"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { setStarred } from "@/lib/actions/audio";
import type { AudioTrack } from "@/lib/audio";
import { formatDuration } from "@/lib/format";

type Tab = "music" | "sfx" | "starred";
type Filters = { genre: string; mood: string; category: string; license: string; length: string };

const NONE: Filters = { genre: "", mood: "", category: "", license: "", length: "" };
const LENGTHS: [string, string, (s: number) => boolean][] = [
  ["short", "Under 1 minute", (s) => s < 60],
  ["medium", "1–3 minutes", (s) => s >= 60 && s < 180],
  ["long", "3 minutes or more", (s) => s >= 180],
];

function Svg({ d, size = 24, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}

const PLAY = "M8 5v14l11-7z";
const PAUSE = "M6 19h4V5H6v14zm8-14v14h4V5h-4z";
const DOWNLOAD = "M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z";
const STAR = "M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z";
const STAR_FILLED = "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";

const added = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function Chip({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className={`relative flex h-8 shrink-0 items-center gap-1 rounded-full border pr-2 pl-3 text-[13px] ${value ? "border-blue bg-blue/10 text-blue" : "border-studio-border"}`}>
      {value ? options.find((o) => o[0] === value)?.[1] : label}
      <Icon name="chevronDown" size={18} />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 cursor-pointer opacity-0">
        <option value="">{`Any ${label.toLowerCase()}`}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function License({ track }: { track: AudioTrack }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  if (!track.attribution) {
    return (
      <span title="You're free to use this in any of your videos" className="text-muted">
        <Icon name="public" size={20} />
      </span>
    );
  }
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-label="License details" title="Attribution required" className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-hover">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
          <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor" fontFamily="Roboto, Arial, sans-serif">cc</text>
        </svg>
      </button>
      {open && (
        <div className="absolute top-9 right-0 z-30 w-[360px] rounded-lg border border-studio-border bg-studio-card p-4 text-left shadow-xl">
          <p className="text-[13px]">You&apos;re free to use this song in any of your videos, but you must include the following in your video description:</p>
          <p className="mt-3 rounded bg-black/5 p-3 text-xs break-words whitespace-pre-wrap dark:bg-white/10">{track.attribution}</p>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(track.attribution!);
              toast("Copied to clipboard");
              setOpen(false);
            }}
            className="mt-3 h-9 rounded-sm px-2 -ml-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover"
          >
            Copy to clipboard
          </button>
        </div>
      )}
    </div>
  );
}

export default function AudioLibrary({ tracks: initial }: { tracks: AudioTrack[] }) {
  const [tracks, setTracks] = useState(initial);
  const [tab, setTab] = useState<Tab>("music");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(NONE);
  const [playing, setPlaying] = useState<AudioTrack | null>(null);
  const [paused, setPaused] = useState(true);
  const [time, setTime] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);

  const values = (key: "genre" | "mood" | "category") => [...new Set(tracks.map((t) => t[key]).filter((v): v is string => Boolean(v)))].sort().map((v) => [v, v] as [string, string]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const length = LENGTHS.find((l) => l[0] === filters.length)?.[2];
    return tracks.filter(
      (t) =>
        (tab === "starred" ? t.starred : t.kind === tab) &&
        (!q || [t.title, t.artist, t.genre, t.mood, t.category].some((v) => v?.toLowerCase().includes(q))) &&
        (!filters.genre || t.genre === filters.genre) &&
        (!filters.mood || t.mood === filters.mood) &&
        (!filters.category || t.category === filters.category) &&
        (!filters.license || (filters.license === "free") === !t.attribution) &&
        (!length || length(t.duration)),
    );
  }, [tracks, tab, query, filters]);

  useEffect(() => {
    const el = audio.current;
    if (!el || !playing) return;
    el.src = playing.url;
    el.play().catch(() => {});
  }, [playing]);

  const toggle = (t: AudioTrack) => {
    if (playing?.id === t.id) {
      if (audio.current?.paused) audio.current.play().catch(() => {});
      else audio.current?.pause();
      return;
    }
    setTime(0);
    setPlaying(t);
  };

  const star = async (t: AudioTrack) => {
    const next = !t.starred;
    setTracks((all) => all.map((x) => (x.id === t.id ? { ...x, starred: next } : x)));
    if (playing?.id === t.id) setPlaying({ ...t, starred: next });
    await setStarred(t.id, next);
    toast(next ? "Added to Starred" : "Removed from Starred");
  };

  const music = tab !== "sfx";
  const filtered = query || Object.values(filters).some(Boolean);

  return (
    <div className={playing ? "pb-20" : ""}>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        {(
          [
            ["music", "Free music"],
            ["sfx", "Sound effects"],
            ["starred", "Starred"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              setFilters(NONE);
            }}
            className={`flex h-12 shrink-0 items-center px-6 text-[15px] ${tab === key ? "border-b-[3px] border-[#cc0000] font-medium" : "text-muted hover:text-current"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-studio-border py-2">
        <Icon name="filters" className="shrink-0 text-muted" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search or filter library" className="h-8 min-w-[200px] flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted" />
        {tab === "music" && (
          <>
            <Chip label="Genre" value={filters.genre} options={values("genre")} onChange={(genre) => setFilters({ ...filters, genre })} />
            <Chip label="Mood" value={filters.mood} options={values("mood")} onChange={(mood) => setFilters({ ...filters, mood })} />
            <Chip
              label="License type"
              value={filters.license}
              options={[
                ["free", "No attribution required"],
                ["cc", "Attribution required"],
              ]}
              onChange={(license) => setFilters({ ...filters, license })}
            />
          </>
        )}
        {tab === "sfx" && <Chip label="Category" value={filters.category} options={values("category")} onChange={(category) => setFilters({ ...filters, category })} />}
        <Chip label="Duration" value={filters.length} options={LENGTHS.map(([v, l]) => [v, l])} onChange={(length) => setFilters({ ...filters, length })} />
        {filtered && (
          <button
            onClick={() => {
              setQuery("");
              setFilters(NONE);
            }}
            className="h-8 shrink-0 rounded-sm px-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover"
          >
            Clear
          </button>
        )}
      </div>
      {shown.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="h-12 border-b border-studio-border text-xs text-muted">
                <th className="w-14" />
                <th className="font-medium">Track title</th>
                <th className="w-44 font-medium">{music ? "Genre" : "Category"}</th>
                {music && <th className="w-32 font-medium">Mood</th>}
                {music && <th className="w-36 font-medium">Artist name</th>}
                <th className="w-24 font-medium">Duration</th>
                {music && <th className="w-28 font-medium">License type</th>}
                <th className="w-28 font-medium">Added</th>
                <th className="w-28" />
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => {
                const current = playing?.id === t.id;
                return (
                  <tr key={t.id} className={`group h-14 border-b border-studio-border hover:bg-studio-bg ${current ? "bg-studio-bg" : ""}`}>
                    <td className="pl-3">
                      <button onClick={() => toggle(t)} aria-label={current && !paused ? "Pause" : "Play"} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                        <Svg d={current && !paused ? PAUSE : PLAY} />
                      </button>
                    </td>
                    <td className={current ? "font-medium" : ""}>{t.title}</td>
                    <td>{t.kind === "music" ? t.genre : t.category}</td>
                    {music && <td>{t.mood ?? "–"}</td>}
                    {music && <td>{t.artist ?? "–"}</td>}
                    <td>{formatDuration(t.duration)}</td>
                    {music && (
                      <td>
                        <License track={t} />
                      </td>
                    )}
                    <td>{added(t.addedAt)}</td>
                    <td className="pr-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => star(t)} aria-label={t.starred ? "Unstar" : "Star"} title={t.starred ? "Unstar" : "Star"} className={`flex size-9 items-center justify-center rounded-full hover:bg-hover ${t.starred ? "text-blue" : "text-muted opacity-0 group-hover:opacity-100"}`}>
                          <Svg d={t.starred ? STAR_FILLED : STAR} size={20} />
                        </button>
                        <a href={`${t.url}?download=1`} download aria-label="Download" title="Download" className="flex h-9 items-center rounded-sm px-2 text-sm font-medium text-blue uppercase opacity-0 group-hover:opacity-100 hover:bg-blue-hover">
                          Download
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center py-24 text-center">
          <Icon name="audioLibrary" size={96} className="text-muted" />
          <p className="mt-6 text-[15px]">{tab === "starred" && !filtered ? "No starred tracks yet" : "No results found"}</p>
          <p className="mt-1 text-[13px] text-muted">{tab === "starred" && !filtered ? "Star tracks to find them here later." : "Try different keywords or remove filters."}</p>
        </div>
      )}
      <audio
        ref={audio}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onEnded={() => setPaused(true)}
        className="hidden"
      />
      {playing && (
        <div className="fixed right-0 bottom-0 left-0 z-20 flex h-16 items-center gap-4 border-t border-studio-border bg-studio-card px-4 lg:left-[255px]">
          <button onClick={() => toggle(playing)} aria-label={paused ? "Play" : "Pause"} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Svg d={paused ? PLAY : PAUSE} />
          </button>
          <div className="w-56 min-w-0 shrink-0">
            <p className="truncate text-[13px] font-medium">{playing.title}</p>
            <p className="truncate text-xs text-muted">{playing.artist ?? playing.category}</p>
          </div>
          <span className="shrink-0 text-xs text-muted tabular-nums">{formatDuration(time)}</span>
          <input
            type="range"
            min={0}
            max={playing.duration}
            step={0.1}
            value={Math.min(time, playing.duration)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setTime(v);
              if (audio.current) audio.current.currentTime = v;
            }}
            aria-label="Seek"
            className="h-1 min-w-0 flex-1 accent-[#065fd4]"
          />
          <span className="shrink-0 text-xs text-muted tabular-nums">{formatDuration(playing.duration)}</span>
          <button onClick={() => star(playing)} aria-label={playing.starred ? "Unstar" : "Star"} className={`flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover ${playing.starred ? "text-blue" : "text-muted"}`}>
            <Svg d={playing.starred ? STAR_FILLED : STAR} size={20} />
          </button>
          <a href={`${playing.url}?download=1`} download aria-label="Download" title="Download" className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover">
            <Svg d={DOWNLOAD} size={20} />
          </a>
          <button
            onClick={() => {
              audio.current?.pause();
              setPlaying(null);
            }}
            aria-label="Close player"
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-hover"
          >
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  );
}
