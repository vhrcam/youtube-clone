"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { Stats } from "@/components/video/VideoStats";
import { mediaTime, type Range, seekTo, setRange, type Storyboard } from "@/components/player/store";
import { toast } from "@/components/Toast";
import RangeStrip from "@/components/video/RangeStrip";
import { createClip, viewClip } from "@/lib/actions/clips";
import { formatAgoShort, formatDuration } from "@/lib/format";
import { shareClip } from "./events";
import { useOtherPanels } from "./useOtherPanels";

const OWN = ["yt:clip"];

type ClipView = { id: string; title: string; start: number; end: number; views: number; createdAt: number; author: { handle: string; name: string; avatar: string | null } };

type Props = { video: { id: string; duration: number; storyboard: Storyboard | null }; clip: ClipView | null; hasChannel: boolean; now: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function Times({ sel }: { sel: Range }) {
  return (
    <div className="mt-3 flex items-center justify-between text-xs leading-[18px] text-muted tabular-nums">
      <span>{formatDuration(sel.start)}</span>
      <span className="rounded-lg border border-divider px-3 py-1.5 text-sm leading-5 text-text">{(sel.end - sel.start).toFixed(1)} seconds</span>
      <span>{formatDuration(sel.end)}</span>
    </div>
  );
}

function Frame({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div data-open="" className="flex h-full flex-col overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20">
      <div className="flex h-14 shrink-0 items-center border-b border-divider pr-2 pl-4">
        <h2 className="flex-1 text-xl leading-7 font-bold">{title}</h2>
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-divider p-3">{footer}</div>}
    </div>
  );
}

export default function ClipPanel({ video, clip, hasChannel, now }: Props) {
  const [mode, setMode] = useState<"create" | "view" | null>(clip ? "view" : null);
  const [sel, setSel] = useState<Range>({ start: 0, end: 15 });
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState(hasChannel);
  const counted = useRef(false);
  const active = mode === "create" ? sel : clip;
  const rangeStart = active?.start ?? -1;
  const rangeEnd = active?.end ?? -1;

  useEffect(() => {
    const onClip = (e: Event) => {
      if ((e as CustomEvent<{ videoId: string }>).detail.videoId !== video.id) return;
      const start = clamp(Math.floor(mediaTime()), 0, Math.max(0, video.duration - 15));
      setSel({ start, end: Math.min(video.duration, start + 15) });
      setTitle("");
      setMode("create");
    };
    window.addEventListener("yt:clip", onClip);
    return () => window.removeEventListener("yt:clip", onClip);
  }, [video.id, video.duration]);

  useEffect(() => {
    setRange(rangeStart < 0 ? null : { start: rangeStart, end: rangeEnd });
  }, [rangeStart, rangeEnd]);

  useEffect(() => () => setRange(null), []);

  useEffect(() => {
    if (!clip || counted.current) return;
    counted.current = true;
    void viewClip(clip.id);
  }, [clip]);

  useOtherPanels(mode !== null, OWN, () => setMode(null));

  const cancel = () => setMode(clip ? "view" : null);

  const share = async () => {
    if (!channel) {
      if (!(await openCreateChannel())) return;
      setChannel(true);
    }
    setBusy(true);
    const result = await createClip({ videoId: video.id, title, start: sel.start, end: sel.end });
    setBusy(false);
    if ("error" in result) return toast(result.error);
    cancel();
    shareClip(video.id, { id: result.id, title: title.trim() });
  };

  if (mode === "create")
    return (
      <Frame
        title="Create clip"
        onClose={cancel}
        footer={
          <>
            <button className="h-9 rounded-full px-4 text-sm font-medium hover:bg-chip-hover" onClick={cancel}>
              Cancel
            </button>
            <button
              disabled={!title.trim() || busy}
              className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-white disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f] dark:disabled:text-muted"
              onClick={share}
            >
              Share clip
            </button>
          </>
        }
      >
        <div className="rounded-lg border border-divider px-3 pt-2 pb-1 focus-within:border-blue">
          <textarea
            ref={(el) => el?.focus({ preventScroll: true })}
            rows={2}
            maxLength={140}
            value={title}
            placeholder="Add title (required)"
            className="block w-full resize-none bg-transparent text-sm leading-5 outline-none placeholder:text-muted"
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          />
          <div className="text-right text-xs leading-[18px] text-muted tabular-nums">{title.length}/140</div>
        </div>
        <div className="mt-6">
          <RangeStrip duration={video.duration} storyboard={video.storyboard} sel={sel} onChange={setSel} onSeek={seekTo} />
          <Times sel={sel} />
        </div>
      </Frame>
    );

  if (mode === "view" && clip)
    return (
      <Frame title="Clip" onClose={() => setMode(null)}>
        <h3 translate="no" className="text-base leading-[22px] font-bold break-words">{clip.title}</h3>
        <div className="mt-1 text-xs leading-[18px] text-muted">
          <Stats views={clip.views} ago={formatAgoShort(clip.createdAt, now)} />
        </div>
        <Link href={`/@${clip.author.handle}`} className="mt-3 flex items-center gap-2 text-sm leading-5">
          <Avatar src={clip.author.avatar} name={clip.author.name} size={24} />
          <span className="text-muted">Clipped by</span>
          <span translate="no" className="font-medium">{clip.author.name}</span>
        </Link>
        <div className="mt-6">
          <RangeStrip duration={video.duration} storyboard={video.storyboard} sel={clip} />
          <Times sel={clip} />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={`/watch?v=${video.id}&t=${Math.floor(clip.start)}s`}
            className="flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover"
          >
            Watch full video
          </Link>
          <button className="flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover" onClick={() => shareClip(video.id, { id: clip.id, title: clip.title })}>
            Share clip
          </button>
        </div>
      </Frame>
    );

  return null;
}
