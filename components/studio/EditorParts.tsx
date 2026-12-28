"use client";

import type HlsType from "hls.js";
import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { finishAtGap } from "@/components/player/hls";
import { editorOptions, findChannels, findVideos, type PickChannel, type PickPlaylist, type PickVideo } from "@/lib/actions/endscreens";
import { formatDuration } from "@/lib/format";
import { input, primary } from "./styles";

export type EditorOptions = Awaited<ReturnType<typeof editorOptions>>;

export const clock = (t: number) => formatDuration(Math.max(0, Math.floor(t)));

export function parseClock(text: string) {
  const parts = text.trim().split(":").map(Number);
  if (!parts.length || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return parts.reduce((total, n) => total * 60 + n, 0);
}

export function useEditorOptions(videoId: string) {
  const [options, setOptions] = useState<EditorOptions | null>(null);
  useEffect(() => {
    editorOptions(videoId).then(setOptions).catch(() => {});
  }, [videoId]);
  return options;
}

export function useHls(ref: React.RefObject<HTMLVideoElement | null>, src: string | null, startAt = 0) {
  const player = useRef<HlsType | null>(null);
  const [levels, setLevels] = useState<number[]>([]);
  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;
    let cancelled = false;
    const seek = () => {
      video.currentTime = startAt;
    };
    video.addEventListener("loadedmetadata", seek, { once: true });
    import("hls.js").then(({ default: Hls }) => {
      if (cancelled) return;
      if (!Hls.isSupported()) {
        video.src = src;
        return;
      }
      const hls = new Hls({ maxBufferLength: 20 });
      player.current = hls;
      finishAtGap(Hls, hls, video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => setLevels(hls.levels.map((l) => Math.min(l.width, l.height))));
      hls.on(Hls.Events.FRAG_BUFFERED, () => {
        for (let i = 0; video.seeking && video.currentTime > 0 && i < video.buffered.length; i++) {
          const gap = video.buffered.start(i) - video.currentTime;
          if (gap > 0 && gap < 0.2) video.currentTime = video.buffered.start(i);
        }
      });
      hls.loadSource(src);
      hls.attachMedia(video);
    });
    return () => {
      cancelled = true;
      video.removeEventListener("loadedmetadata", seek);
      player.current?.destroy();
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, src]);
  return { player, levels };
}

export function PlayButton({ videoRef, playing }: { videoRef: React.RefObject<HTMLVideoElement | null>; playing: boolean }) {
  const toggle = () => {
    const video = videoRef.current;
    if (video?.paused) video.play().catch(() => {});
    else video?.pause();
  };
  return (
    <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
      <Icon name={playing ? "pause" : "playSmall"} />
    </button>
  );
}

export function EditorShell({ title, dirty, saving, onSave, onClose, children }: { title: string; dirty: boolean; saving: boolean; onSave: () => void; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[2200] flex flex-col bg-studio-bg" role="dialog" aria-label={title}>
      <div className="flex h-16 shrink-0 items-center gap-4 border-b border-studio-border pr-4 pl-6">
        <h2 className="flex-1 text-xl font-medium">{title}</h2>
        <button disabled={!dirty || saving} onClick={onSave} className={primary}>
          Save
        </button>
        <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1">{children}</div>
    </div>
  );
}

function Row({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded px-2 py-2 text-left hover:bg-hover ${selected ? "bg-hover" : ""}`}>
      {children}
    </button>
  );
}

function VideoRow({ video, selected, onPick }: { video: PickVideo; selected: boolean; onPick: (v: PickVideo) => void }) {
  return (
    <Row selected={selected} onClick={() => onPick(video)}>
      <span className="relative w-[120px] shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={video.thumbnail} alt="" className="aspect-video w-full rounded object-cover" />
        <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-[11px] leading-4 text-white">{clock(video.duration)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm">{video.title}</span>
        <span className="block truncate text-xs text-muted">{video.channel}</span>
      </span>
    </Row>
  );
}

export function VideoPicker({ options, value, own = false, onPick }: { options: EditorOptions | null; value?: string; own?: boolean; onPick: (v: PickVideo) => void }) {
  const [tab, setTab] = useState<"yours" | "search">("yours");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickVideo[]>([]);
  useEffect(() => {
    if (tab !== "search" || !q.trim()) return;
    const t = setTimeout(() => findVideos(q).then(setResults).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [tab, q]);
  const list = tab === "yours" ? (options?.videos ?? []) : q.trim() ? results : [];
  return (
    <div>
      {!own && (
        <div className="flex gap-6 border-b border-studio-border">
          {(["yours", "search"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`h-10 border-b-2 text-sm font-medium ${tab === t ? "border-text" : "border-transparent text-muted"}`}>
              {t === "yours" ? "Your videos" : "Search YouTube"}
            </button>
          ))}
        </div>
      )}
      {tab === "search" && (
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a video" className={`${input} mt-3 h-10 w-full px-3 text-sm`} />
      )}
      <div className="mt-2 max-h-[340px] overflow-y-auto">
        {list.map((v) => (
          <VideoRow key={v.id} video={v} selected={v.id === value} onPick={onPick} />
        ))}
        {tab === "yours" && options && !options.videos.length && <p className="px-2 py-4 text-sm text-muted">You don&apos;t have any other videos yet.</p>}
      </div>
    </div>
  );
}

export function PlaylistPicker({ playlists, value, onPick }: { playlists: PickPlaylist[]; value?: string; onPick: (p: PickPlaylist) => void }) {
  if (!playlists.length) return <p className="py-4 text-sm text-muted">Create a public playlist on your channel to add it here.</p>;
  return (
    <div className="max-h-[340px] overflow-y-auto">
      {playlists.map((p) => (
        <Row key={p.id} selected={p.id === value} onClick={() => onPick(p)}>
          <span className="relative w-[120px] shrink-0">
            {p.thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.thumbnail} alt="" className="aspect-video w-full rounded object-cover" />
            ) : (
              <span className="block aspect-video w-full rounded bg-chip" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm">{p.title}</span>
            <span className="block text-xs text-muted">
              {p.count} video{p.count === 1 ? "" : "s"}
            </span>
          </span>
        </Row>
      ))}
    </div>
  );
}

export function ChannelPicker({ value, known, onPick }: { value?: string; known: PickChannel[]; onPick: (c: PickChannel) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickChannel[]>([]);
  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(() => findChannels(q).then(setResults).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  const current = known.find((c) => c.id === value);
  return (
    <div>
      {current && (
        <div className="mb-3 flex items-center gap-3 rounded border border-studio-border px-3 py-2">
          <Avatar src={current.avatar} name={current.name} size={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm">{current.name}</span>
            <span className="block truncate text-xs text-muted">@{current.handle}</span>
          </span>
        </div>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a channel" className={`${input} h-10 w-full px-3 text-sm`} />
      <div className="mt-2 max-h-[260px] overflow-y-auto">
        {(q.trim() ? results : []).map((c) => (
          <Row key={c.id} selected={c.id === value} onClick={() => onPick(c)}>
            <Avatar src={c.avatar} name={c.name} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{c.name}</span>
              <span className="block truncate text-xs text-muted">@{c.handle}</span>
            </span>
          </Row>
        ))}
      </div>
    </div>
  );
}

export function ClockField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (t: number) => void }) {
  const [text, setText] = useState(clock(value));
  const [last, setLast] = useState(value);
  if (last !== value) {
    setLast(value);
    setText(clock(value));
  }
  const commit = () => {
    const t = parseClock(text);
    if (t == null) return setText(clock(value));
    const next = Math.min(max, Math.max(min, t));
    onChange(next);
    setText(clock(next));
  };
  return (
    <label className={`${input} block px-3 pt-2 pb-2`}>
      <span className="block text-xs text-muted">{label}</span>
      <input value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} className="mt-1 w-full bg-transparent text-base tabular-nums outline-none" />
    </label>
  );
}
