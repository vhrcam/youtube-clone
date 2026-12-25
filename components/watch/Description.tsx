"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Avatar from "@/components/Avatar";
import { usePremiereClock } from "@/components/player/premiere";
import { sprite } from "@/components/player/ProgressBar";
import { liveStore, seekTo, type Storyboard } from "@/components/player/store";
import TrackArt from "@/components/shorts/TrackArt";
import type { Chapter } from "@/lib/chapters";
import { formatAgo, formatAgoShort, formatCount, formatDate, formatDuration, formatFullViews, formatSubscribers, formatViews } from "@/lib/format";
import type { HypeState } from "@/lib/hype";
import { HypeIcon } from "./icons";

type Props = {
  views: number;
  publishedAt: number;
  now: number;
  text: string;
  tags: string[];
  chapters: Chapter[];
  storyboard: Storyboard | null;
  transcript: boolean;
  channel: { handle: string; name: string; avatar: string | null; subscribers: number };
  live?: { state: "live" | "ended"; videoId: string; startedAt: number; watching: number };
  premiere?: { videoId: string; at: number | null; duration: number; watching: number; stream?: boolean };
  hype?: { videoId: string; state: HypeState } | null;
  music?: { id: string; title: string; artist: string | null }[];
  altered?: boolean;
};

function HypePoints({ videoId, initial }: { videoId: string; initial: HypeState }) {
  const [state, setState] = useState(initial);
  useEffect(() => {
    const onHyped = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; state: HypeState }>).detail;
      if (detail.videoId === videoId) setState(detail.state);
    };
    window.addEventListener("yt:hyped", onHyped);
    return () => window.removeEventListener("yt:hyped", onHyped);
  }, [videoId]);
  if (!state.total) return null;
  const points = `${formatCount(state.total)} hype points`;
  return (
    <>
      {state.rank && (
        <span className="mr-2 inline-flex items-center gap-0.5 align-bottom text-muted">
          <HypeIcon className="size-5" />#{state.rank} hyped
        </span>
      )}
      {state.eligible ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent("yt:hype-open", { detail: { videoId } }));
          }}
          className="mr-2 font-medium text-muted"
        >
          {points}
        </button>
      ) : (
        <span className="mr-2 text-muted">{points}</span>
      )}
      {state.mine > 0 && (
        <Link href="/feed/hype" onClick={(e) => e.stopPropagation()} className="mr-2 text-blue">
          Leaderboard
        </Link>
      )}
    </>
  );
}

function Watching({ videoId, initial, label = "watching now" }: { videoId: string; initial: number; label?: string }) {
  const live = useSyncExternalStore(liveStore.subscribe, liveStore.get, () => null);
  const count = live?.id === videoId ? live.viewers : initial;
  return (
    <span className="mr-2">
      {count.toLocaleString("en-US")} {label}
    </span>
  );
}

function Started({ at, duration, now }: { at: number; duration: number; now: number }) {
  const { now: clock } = usePremiereClock(at, duration, now);
  return <span className="mr-2">Premiere in progress. Started {clock - at < 60_000 ? "less than 1 minute ago" : formatAgo(at, clock)}</span>;
}

function Streaming({ since, now }: { since: number; now: number }) {
  const [clock, setClock] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);
  return <>Started streaming {formatAgo(since, clock)}</>;
}

const TOKEN = /(https?:\/\/[^\s]+)|(?<![\w:/])((?:\d{1,2}:)?\d{1,2}:\d{2})(?![\w:])|(?<![\w/])(#[\p{L}\p{N}_]+)|(?<![\w/])(@[\w.-]+)/gu;

function seconds(stamp: string) {
  return stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

function jump(time: number) {
  seekTo(time);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const LINE = 20;

function Snippet({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; cut: boolean } | null>(null);

  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => {
      const frame = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const line = Math.max(0, Math.round(frame.height / LINE) - 1);
      const ends = [...range.getClientRects()].filter((r) => Math.floor((r.top + r.height / 2 - frame.top) / LINE) === line).map((r) => r.right - frame.left);
      const end = Math.max(0, ...ends);
      const limit = frame.width - more.current!.offsetWidth;
      const x = end > 0 ? end + 4 : 0;
      setAt({ x: Math.min(x, limit), y: line * LINE, cut: x > limit });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div className="relative">
      <div
        ref={box}
        className={`max-h-[60px] min-h-5 overflow-hidden break-words whitespace-pre-wrap ${at?.cut ? "[mask:linear-gradient(#000_0_0)_top/100%_calc(100%-20px)_no-repeat,linear-gradient(to_left,transparent_48px,#000_72px)_bottom/100%_20px_no-repeat]" : ""}`}
      >
        <Linkified text={text} />
      </div>
      <span ref={more} className={`absolute font-medium ${at ? "" : "invisible"}`} style={{ left: at?.x ?? 0, top: at?.y ?? 0 }}>
        ...more
      </span>
    </div>
  );
}

export function Linkified({ text, times = true }: { text: string; times?: boolean }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const [whole, url, stamp, tag, mention] = m;
    const key = m.index;
    if (url)
      parts.push(
        <a key={key} href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-blue" onClick={(e) => e.stopPropagation()}>
          {url}
        </a>,
      );
    else if (stamp && !times) parts.push(stamp);
    else if (stamp)
      parts.push(
        <a
          key={key}
          href={`?t=${seconds(stamp)}`}
          className="text-blue"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            jump(seconds(stamp));
          }}
        >
          {stamp}
        </a>,
      );
    else if (tag)
      parts.push(
        <Link key={key} href={`/hashtag/${encodeURIComponent(tag.slice(1).toLowerCase())}`} className="text-blue" onClick={(e) => e.stopPropagation()}>
          {tag}
        </Link>,
      );
    else
      parts.push(
        <Link key={key} href={`/${mention}`} className="text-blue" onClick={(e) => e.stopPropagation()}>
          {mention}
        </Link>,
      );
    last = m.index + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

export function HowItWasMade() {
  return (
    <>
      <h2 className="text-xl leading-7 font-bold">How this content was made</h2>
      <h3 className="mt-3 text-sm leading-5 font-medium">Altered or synthetic content</h3>
      <p className="text-sm leading-5 text-muted">
        Sound or visuals were significantly edited or digitally generated.{" "}
        <Link href="/unavailable" className="text-blue">
          Learn more
        </Link>
      </p>
    </>
  );
}

export default function Description(p: Props) {
  const [open, setOpen] = useState(false);
  const { now: clock, phase } = usePremiereClock(p.premiere?.at, p.premiere?.duration ?? 0, p.now, 60_000);
  const hashtags = p.tags.slice(0, 3).map((t) => `#${t.replace(/\s+/g, "")}`);

  return (
    <div
      className={`mt-3 rounded-xl bg-chip p-3 text-sm leading-5 ${open ? "" : "cursor-pointer hover:bg-chip-hover"}`}
      onClick={() => !open && setOpen(true)}
    >
      <div className="font-medium">
        {p.premiere?.stream ? (
          <>
            <Watching videoId={p.premiere.videoId} initial={p.premiere.watching} label="waiting" />
            {p.premiere.at != null && <span className="mr-2">Scheduled for {formatDate(p.premiere.at)}</span>}
          </>
        ) : p.premiere?.at != null && phase ? (
          <>
            <Watching videoId={p.premiere.videoId} initial={p.premiere.watching} label={phase === "upcoming" ? "waiting" : "watching now"} />
            {phase === "upcoming" ? (
              <span className="mr-2">Premieres {formatDate(p.premiere.at)}</span>
            ) : (
              <Started at={p.premiere.at} duration={p.premiere.duration} now={clock} />
            )}
          </>
        ) : p.premiere?.at != null ? (
          <>
            <span className="mr-2">{open ? formatFullViews(p.views) : formatViews(p.views)}</span>
            <span className="mr-2">{open ? `Premiered ${formatDate(p.premiere.at)}` : `Premiered ${formatAgoShort(p.premiere.at, clock)}`}</span>
          </>
        ) : p.live?.state === "live" ? (
          <>
            <Watching videoId={p.live.videoId} initial={p.live.watching} />
            <span className="mr-2">
              {open ? `Started streaming on ${formatDate(p.live.startedAt)}` : <Streaming since={p.live.startedAt} now={p.now} />}
            </span>
          </>
        ) : p.live ? (
          <>
            <span className="mr-2">{open ? formatFullViews(p.views) : formatViews(p.views)}</span>
            <span className="mr-2">{open ? `Streamed live on ${formatDate(p.live.startedAt)}` : `Streamed ${formatAgoShort(p.live.startedAt, p.now)}`}</span>
          </>
        ) : open ? (
          <>
            <span className="mr-2">{formatFullViews(p.views)}</span>
            <span className="mr-2">{formatDate(p.publishedAt)}</span>
          </>
        ) : (
          <>
            <span className="mr-2">{formatViews(p.views)}</span>
            <span className="mr-2">{formatAgoShort(p.publishedAt, p.now)}</span>
          </>
        )}
        {p.hype && <HypePoints videoId={p.hype.videoId} initial={p.hype.state} />}
        {hashtags.map((h) => (
          <Link key={h} href={`/hashtag/${encodeURIComponent(h.slice(1).toLowerCase())}`} className="mr-1 text-blue" onClick={(e) => e.stopPropagation()}>
            {h}
          </Link>
        ))}
      </div>

      {open ? (
        <>
          <div className="break-words whitespace-pre-wrap">
            <Linkified text={p.text} />
          </div>

          {p.chapters.length > 0 && (
            <section className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base leading-[22px] font-bold">Chapters</h2>
                <button className="h-9 rounded-full px-4 font-medium hover:bg-chip-hover" onClick={() => window.dispatchEvent(new CustomEvent("yt:chapters"))}>
                  View all
                </button>
              </div>
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                {p.chapters.map((c) => (
                  <button key={c.start} className="flex w-[168px] shrink-0 flex-col rounded-lg text-left hover:bg-chip-hover" onClick={() => jump(c.start)}>
                    <div
                      className="aspect-video w-full rounded-lg bg-black bg-no-repeat"
                      style={p.storyboard ? sprite(p.storyboard, c.start + 1, 168).style : undefined}
                    />
                    <div className="px-1 pt-2 pb-1">
                      <div className="line-clamp-2 font-medium">{c.title}</div>
                      <div className="mt-1 text-xs leading-[18px] text-blue">{formatDuration(c.start)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {p.music && p.music.length > 0 && (
            <section className="mt-6">
              <h2 className="text-xl leading-7 font-bold">Music</h2>
              <div className="no-scrollbar mt-1 flex gap-6 overflow-x-auto">
                {p.music.map((song) => (
                  <Link key={song.id} href={`/source/${song.id}/shorts`} className="flex shrink-0 gap-4">
                    <TrackArt icon={48} className="size-[164px] rounded-lg" />
                    <div className="w-[160px] min-w-0">
                      <h3 className="line-clamp-2 text-sm leading-5">{song.title}</h3>
                      {song.artist && <p className="mt-0.5 truncate text-xs leading-[18px] text-muted">{song.artist}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {p.altered && (
            <section className="mt-6">
              <HowItWasMade />
            </section>
          )}

          {p.transcript && (
            <section className="mt-6">
              <h2 className="text-base leading-[22px] font-bold">Transcript</h2>
              <p className="mt-1 text-muted">Follow along using the transcript.</p>
              <button
                className="mt-3 h-9 rounded-full border border-divider px-4 font-medium text-blue hover:bg-blue-hover hover:border-transparent"
                onClick={() => window.dispatchEvent(new CustomEvent("yt:transcript"))}
              >
                Show transcript
              </button>
            </section>
          )}

          <section className="mt-6">
            <Link href={`/@${p.channel.handle}`} className="flex items-center gap-3">
              <Avatar src={p.channel.avatar} name={p.channel.name} size={56} />
              <div>
                <div className="text-base leading-[22px] font-bold">{p.channel.name}</div>
                <div className="text-xs leading-[18px] text-muted">{formatSubscribers(p.channel.subscribers)}</div>
              </div>
            </Link>
            <div className="mt-4 flex gap-2">
              <Link href={`/@${p.channel.handle}/videos`} className="flex h-9 items-center rounded-full border border-divider px-4 font-medium hover:bg-chip-hover">
                Videos
              </Link>
              <Link href={`/@${p.channel.handle}`} className="flex h-9 items-center rounded-full border border-divider px-4 font-medium hover:bg-chip-hover">
                About
              </Link>
            </div>
          </section>

          <button className="mt-6 block font-medium" onClick={() => setOpen(false)}>
            Show less
          </button>
        </>
      ) : (
        <Snippet text={p.text} />
      )}
    </div>
  );
}
