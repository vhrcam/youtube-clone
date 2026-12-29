"use client";

import type HlsType from "hls.js";
import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { finishAtGap, skipGaps } from "@/components/player/hls";
import { editorOptions, findChannels, findVideos, type PickChannel, type PickPlaylist, type PickVideo } from "@/lib/actions/endscreens";
import { formatDuration } from "@/lib/format";
import { input } from "./styles";

export type EditorOptions = Awaited<ReturnType<typeof editorOptions>>;

export const clock = (t: number) => formatDuration(Math.max(0, Math.floor(t)));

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
      skipGaps(Hls, hls, video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => setLevels(hls.levels.map((l) => Math.min(l.width, l.height))));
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

function Row({ selected = false, onClick, children }: { selected?: boolean; onClick: () => void; children: React.ReactNode }) {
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
        <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-[11px] leading-4 text-white">{clock(video.duration)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm">{video.title}</span>
        <span className="block truncate text-xs text-muted">{video.channel}</span>
      </span>
    </Row>
  );
}

export function VideoPicker({ options, value, own = false, onPick }: { options: Pick<EditorOptions, "videos"> | null; value?: string; own?: boolean; onPick: (v: PickVideo) => void }) {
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

export function PlaylistPicker({ playlists, onPick }: { playlists: PickPlaylist[]; onPick: (p: PickPlaylist) => void }) {
  if (!playlists.length) return <p className="py-4 text-sm text-muted">Create a public playlist on your channel to add it here.</p>;
  return (
    <div className="max-h-[340px] overflow-y-auto">
      {playlists.map((p) => (
        <Row key={p.id} onClick={() => onPick(p)}>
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

export function ChannelPicker({ skip, onPick }: { skip?: string; onPick: (c: PickChannel) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PickChannel[]>([]);
  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(() => findChannels(q).then(setResults).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a channel" className={`${input} h-10 w-full px-3 text-sm`} />
      <div className="mt-2 max-h-[260px] overflow-y-auto">
        {(q.trim() ? results.filter((c) => c.id !== skip) : []).map((c) => (
          <Row key={c.id} onClick={() => onPick(c)}>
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
