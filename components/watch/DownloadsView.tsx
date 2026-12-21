"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { playInMini } from "@/components/player/store";
import { ChannelName } from "@/components/video/VideoCard";
import Thumbnail from "@/components/video/Thumbnail";
import { BRAND } from "@/lib/brand";
import { formatAgo, formatViews } from "@/lib/format";
import { DownloadConfirm, ProgressRing } from "./DownloadButton";
import { type Download, formatSize, percent, storedFile, useDownloads } from "./downloads";
import { openSave, openShare, saveToWatchLater } from "./events";

function EmptyArt() {
  return (
    <svg viewBox="0 0 120 96" aria-hidden className="h-24 w-[120px] text-[#909090] dark:text-[#717171]">
      <circle cx="10" cy="50" r="3" fill="currentColor" fillOpacity="0.3" />
      <circle cx="106" cy="66" r="5" fill="currentColor" fillOpacity="0.3" />
      <path d="M19 60l2.4 5.6L27 68l-5.6 2.4L19 76l-2.4-5.6L11 68l5.6-2.4z" fill="currentColor" fillOpacity="0.45" />
      <path d="M41 42h38l9 42H32z" fill="currentColor" fillOpacity="0.18" />
      <ellipse cx="60" cy="86" rx="27" ry="5" fill="currentColor" fillOpacity="0.3" />
      <path d="M55 52h10v14h8L60 79 47 66h8z" className="fill-bg" />
      <ellipse cx="60" cy="34" rx="54" ry="12" fill="currentColor" fillOpacity="0.55" />
      <path d="M35 31a25 22 0 0150 0z" fill="currentColor" fillOpacity="0.8" />
      <circle cx="45" cy="33" r="3.5" className="fill-bg" />
      <circle cx="60" cy="35" r="3.5" className="fill-bg" />
      <circle cx="75" cy="33" r="3.5" className="fill-bg" />
    </svg>
  );
}

const subscribeOnline = (fn: () => void) => {
  window.addEventListener("online", fn);
  window.addEventListener("offline", fn);
  return () => {
    window.removeEventListener("online", fn);
    window.removeEventListener("offline", fn);
  };
};

function useStoredThumb(rec: Download) {
  const [url, setUrl] = useState<string | null>(null);
  const ready = rec.state === "done";
  useEffect(() => {
    let live = true;
    let made: string | null = null;
    void storedFile(rec.user, rec.id, "thumb").then((blob) => {
      if (!blob || !live) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [rec.user, rec.id, ready]);
  return url ?? rec.thumbnail;
}

function CardMenu({ rec, onRemove }: { rec: Download; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const run = (fn: () => void) => () => {
    close();
    fn();
  };
  return (
    <div ref={ref} data-open={open || undefined} className="relative -mt-2 -mr-3 opacity-0 group-hover:opacity-100 focus-within:opacity-100 data-[open]:opacity-100">
      <button aria-label="Action menu" onClick={() => setOpen(!open)} className="flex size-10 items-center justify-center rounded-full active:bg-press">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-10 right-0 w-max min-w-[220px]">
          <MenuItem icon={<Icon name="watchLater" />} onClick={run(() => saveToWatchLater(rec.id))}>
            Save to Watch later
          </MenuItem>
          <MenuItem icon={<Icon name="playlists" />} onClick={run(() => openSave(rec.id))}>
            Save to playlist
          </MenuItem>
          <MenuItem icon={<Icon name="upload" />} onClick={run(() => openShare(rec.id))}>
            Share
          </MenuItem>
          <MenuItem icon={<Icon name="trash" />} onClick={run(onRemove)}>
            Remove from downloads
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

function DownloadCard({ rec, now, online }: { rec: Download; now: number; online: boolean }) {
  const thumb = useStoredThumb(rec);
  const [removing, setRemoving] = useState(false);
  const href = `/watch?v=${rec.id}`;
  const done = rec.state === "done";
  const pct = percent(rec);
  const playOffline = (e: React.MouseEvent) => {
    if (online || !done) return;
    e.preventDefault();
    playInMini({
      id: rec.id,
      title: rec.title,
      hls: `/stream/${rec.id}/master.m3u8`,
      duration: rec.duration,
      poster: thumb,
      channel: { name: rec.channel.name, handle: rec.channel.handle },
      storyboard: null,
      captions: rec.captions,
      chapters: [],
      start: 0,
      offline: rec.user,
    });
  };
  return (
    <div className="group relative min-w-0">
      <Link href={href} onClick={playOffline} className="relative block">
        <Thumbnail src={thumb} duration={rec.duration} progress={null} />
        {!done && (
          <div className="absolute inset-0 grid place-items-center rounded-xl bg-black/60 text-white">
            <div className="flex flex-col items-center gap-1 text-sm font-medium tabular-nums">
              <ProgressRing value={pct} className="size-12" />
              {rec.state === "paused" ? "Paused" : `${pct}%`}
            </div>
          </div>
        )}
      </Link>
      <div className="mt-3 flex">
        <Link href={`/@${rec.channel.handle}`} className="mr-3 shrink-0" aria-label={rec.channel.name}>
          <Avatar src={rec.channel.avatar} name={rec.channel.name} size={36} />
        </Link>
        <div className="min-w-0 flex-1 pr-6">
          <Link href={href} onClick={playOffline} title={rec.title}>
            <h3 className="line-clamp-2 text-base leading-[22px] font-medium">{rec.title}</h3>
          </Link>
          <div className="mt-1 text-sm leading-5 text-muted">
            <ChannelName channel={rec.channel} />
            <p>
              {formatViews(rec.views)} • {formatAgo(rec.publishedAt, now)}
            </p>
            <p>{done ? `${rec.quality}p • ${formatSize(rec.total)}` : rec.state === "paused" ? "Waiting for connection" : `Downloading… ${formatSize(rec.done)} of ${formatSize(rec.total)}`}</p>
          </div>
        </div>
        <CardMenu rec={rec} onRemove={() => setRemoving(true)} />
      </div>
      {removing && <DownloadConfirm rec={rec} onClose={() => setRemoving(false)} />}
    </div>
  );
}

export default function DownloadsView({ user, premium, now }: { user: string | null; premium: boolean; now: number }) {
  const list = useDownloads(premium ? user : null);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const any = Boolean(list?.length);
  useEffect(() => {
    if (any) void import("hls.js");
  }, [any]);
  return (
    <div className="px-6">
      <div className="flex h-[50px] items-center justify-between gap-4">
        <h1 className="truncate text-4xl leading-[50px] font-bold">Downloads</h1>
        <Link
          href="/account_downloads"
          aria-label="Settings"
          className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-black/20 px-[15px] text-sm font-medium hover:bg-hover dark:border-white/20"
        >
          <Icon name="settings" />
          Settings
        </Link>
      </div>
      {user && !premium ? (
        <div className="mt-6 flex flex-col items-center pt-7 pb-10 text-center">
          <EmptyArt />
          <h2 className="mt-8 text-base leading-[22px] font-medium">Download videos with {BRAND} Premium</h2>
          <p className="mt-1 max-w-[400px] text-sm leading-5 text-muted">Watch offline when you don&apos;t have a connection, without ads, and in the background.</p>
          <Link href="/premium" className="mt-5 flex h-9 items-center rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] dark:bg-[#3ea6ff] dark:text-[#0f0f0f] dark:hover:bg-[#65b8ff]">
            Get {BRAND} Premium
          </Link>
        </div>
      ) : premium && list === null ? null : list?.length ? (
        <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10 pb-10">
          {list.map((rec) => (
            <DownloadCard key={rec.key} rec={rec} now={now} online={online} />
          ))}
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center pt-7 pb-10 text-center">
          <EmptyArt />
          <p className="mt-8 text-sm leading-5 text-muted">Videos you download will appear here</p>
        </div>
      )}
    </div>
  );
}
