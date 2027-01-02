"use client";

import Link from "next/link";
import { type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { usePremiereClock } from "@/components/player/premiere";
import { sprite } from "@/components/player/ProgressBar";
import { liveStore, mediaTime, seekTo, type Storyboard } from "@/components/player/store";
import TrackArt from "@/components/shorts/TrackArt";
import { type Chapter, chapterAt } from "@/lib/chapters";
import type { ShownCard } from "@/lib/endscreens";
import type { Course } from "@/lib/playlists";
import { formatAgo, formatAgoShort, formatCount, formatDate, formatDuration, formatFullViews, formatSubscribers, formatViews } from "@/lib/format";
import { MENTION } from "@/lib/handles";
import type { HypeState } from "@/lib/hype";
import { leave } from "@/lib/leave";
import CourseSection from "./CourseSection";
import { AboutIcon, CalendarIcon, ChevronDownIcon, ChevronRightIcon, HypeIcon, InfoIcon, LikeIcon, SongIcon, VideosIcon } from "./icons";
import InfoCards from "./InfoCards";
import KidsPromo from "./KidsPromo";

export type Made = "ai" | "dubbed" | null;

type Props = {
  videoId: string;
  views: number;
  likes: number | null;
  publishedAt: number;
  now: number;
  text: string;
  links: boolean;
  tags: string[];
  location: string | null;
  ageRestricted: boolean;
  chapters: Chapter[];
  storyboard: Storyboard | null;
  transcript: boolean;
  course: Course | null;
  channel: { handle: string; name: string; avatar: string | null; subscribers: number; links: { title: string; url: string }[] };
  cards: ShownCard[];
  live?: { state: "live" | "ended"; videoId: string; startedAt: number; watching: number };
  premiere?: { videoId: string; at: number | null; duration: number; watching: number; stream?: boolean };
  hype?: { videoId: string; state: HypeState } | null;
  music?: { id: string; title: string; artist: string | null }[];
  made: Made;
};

function HypePoints({ videoId, initial, open }: { videoId: string; initial: HypeState; open: boolean }) {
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
          className={`mr-2 font-medium ${open ? "text-blue" : "text-muted"}`}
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

const TOKEN = new RegExp(`${/(https?:\/\/[^\s]+)|(?<![\w:/])((?:\d{1,2}:)?\d{1,2}:\d{2})(?![\w:])|(?<![\w/])(#[\p{L}\p{N}_]+)/u.source}|${MENTION.source}`, "gu");

function seconds(stamp: string) {
  return stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

function jump(time: number) {
  seekTo(time);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const LINE = 20;

function Snippet({ text, links }: { text: string; links: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; cut: boolean } | null>(null);

  useLayoutEffect(() => {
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
        translate="no"
        className={`max-h-[60px] min-h-5 overflow-hidden break-words whitespace-pre-wrap ${at?.cut ? "[mask:linear-gradient(#000_0_0)_top/100%_calc(100%-20px)_no-repeat,linear-gradient(to_left,transparent_48px,#000_72px)_bottom/100%_20px_no-repeat]" : ""}`}
      >
        <Linkified text={text} links={links} event="video_description" />
      </div>
      <span ref={more} className={`absolute font-medium ${at ? "" : "invisible"}`} style={{ left: at?.x ?? 0, top: at?.y ?? 0 }}>
        ...more
      </span>
    </div>
  );
}

export function Linkified({ text, links = true, times = true, event = "comments" }: { text: string; links?: boolean; times?: boolean; event?: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const [whole, url, stamp, tag, mention] = m;
    const key = m.index;
    if (url && !links) parts.push(url);
    else if (url)
      parts.push(
        <a key={key} href={leave(url, event)} target="_blank" rel="nofollow" className="text-blue" onClick={(e) => e.stopPropagation()}>
          {url.length > 40 ? `${url.slice(0, 37)}...` : url}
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

const MADE = {
  ai: { title: "Made with AI", text: "Sounds or visuals were altered or fully generated.", help: 15447836 },
  dubbed: { title: "Auto-dubbed", text: "Audio tracks for some languages were automatically generated.", help: 15569972 },
};

const madeText = (made: keyof typeof MADE) => (
  <>
    {MADE[made].text}{" "}
    <a href={`https://support.google.com/youtube/answer/${MADE[made].help}`} target="_blank" rel="noreferrer" className="text-blue">
      Learn more
    </a>
  </>
);

export function HowItWasMade({ made }: { made: Made }) {
  return (
    made && (
      <section className="pt-4 pb-5">
        <h2 className="text-xl leading-7 font-bold">How this was made</h2>
        <h3 className="mt-3 text-sm leading-5 font-medium">{MADE[made].title}</h3>
        <p className="text-sm leading-5 text-muted">
          {madeText(made)}
        </p>
      </section>
    )
  );
}

type DetailProps = { icon: ReactNode; label: string; value: string; sheet?: ReactNode };

function Detail({ icon, label, value, sheet }: DetailProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative flex h-12 items-center px-2">
      {sheet && <button aria-label={`${label}: ${value}`} aria-haspopup="menu" aria-expanded={open} className="absolute inset-0 rounded-lg" onClick={() => setOpen(!open)} />}
      <span className="mr-3 text-muted [&>svg]:size-4">{icon}</span>
      <span className="flex-1 text-muted">{label}</span>
      <span className="pointer-events-none relative ml-3 flex items-center font-medium">
        {value}
        {sheet && <ChevronDownIcon className="ml-1 size-[18px]" />}
        {open && <MenuPanel className="pointer-events-auto top-full left-0 mt-1.5 font-normal max-[700px]:right-0 max-[700px]:left-auto">{sheet}</MenuPanel>}
      </span>
    </div>
  );
}

const HEADING = "text-xl leading-7 font-bold";
const PILL = "flex h-10 items-center rounded-full border border-outline px-[15px] font-medium hover:border-transparent";

function Chapters({ chapters, storyboard }: { chapters: Chapter[]; storyboard: Storyboard | null }) {
  const [time, setTime] = useState(mediaTime);
  const active = chapterAt(chapters, time);
  useEffect(() => {
    const timer = setInterval(() => setTime(mediaTime()), 250);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="py-4">
      <div className="flex items-center justify-between">
        <h2 className={HEADING}>Chapters</h2>
        <button className={`${PILL} hover:bg-chip-hover`} onClick={() => window.dispatchEvent(new CustomEvent("yt:chapters"))}>
          View all
        </button>
      </div>
      <div className="no-scrollbar mt-1 flex gap-3 overflow-x-auto">
        {chapters.map((c, i) => (
          <button key={c.start} aria-current={i === active || undefined} className="flex h-[165px] w-[156px] shrink-0 flex-col px-[3px] pt-1 text-left" onClick={() => jump(c.start)}>
            <span
              className={`h-[85px] shrink-0 rounded-lg bg-black bg-no-repeat ${i === active ? "outline-2 -outline-offset-2 outline-blue" : ""}`}
              style={storyboard ? sprite(storyboard, c.start + 1, 150).style : undefined}
            />
            <span className="relative block px-1 pt-2">
              {i < chapters.length - 1 && <span className="absolute top-[15px] left-1 h-0.5 w-[168px] bg-blue-hover" />}
              <span className="relative block w-fit rounded-xs bg-blue-hover px-1 text-xs leading-[18px] text-blue">{formatDuration(c.start)}</span>
              <span translate="no" className="mt-2 line-clamp-2 font-medium">{c.title}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function Description({ kids, ...props }: Props & { kids: boolean }) {
  const [open, setOpen] = useState(false);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const showCards = async () => {
      if (document.fullscreenElement) await document.exitFullscreen();
      flushSync(() => setOpen(true));
      section.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    };
    window.addEventListener("yt:cards", showCards);
    return () => window.removeEventListener("yt:cards", showCards);
  }, []);
  return (
    <div className={`mt-3 flex flex-col gap-3 ${open ? "" : "@min-[812px]:flex-row"}`}>
      <Box {...props} open={open} setOpen={setOpen} section={section} />
      {kids && <KidsPromo below={open} />}
    </div>
  );
}

function Box({ open, setOpen, section, ...p }: Props & { open: boolean; setOpen: (open: boolean) => void; section: RefObject<HTMLElement | null> }) {
  const { now: clock, phase } = usePremiereClock(p.premiere?.at, p.premiere?.duration ?? 0, p.now, 60_000);
  const live = useSyncExternalStore(liveStore.subscribe, liveStore.get, () => null);
  const links = p.location
    ? [{ text: p.location.toUpperCase(), href: `/results?search_query=${encodeURIComponent(p.location)}` }]
    : p.tags.slice(0, 3).map((t) => t.replace(/\s+/g, "")).map((t) => ({ text: `#${t}`, href: `/hashtag/${encodeURIComponent(t.toLowerCase())}` }));

  return (
    <div
      className={`min-w-0 rounded-xl bg-chip p-3 text-sm leading-5 ${open ? "" : "cursor-pointer hover:bg-chip-hover @min-[812px]:flex-1"}`}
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
        {p.hype && <HypePoints videoId={p.hype.videoId} initial={p.hype.state} open={open} />}
        {links.map((l) => (
          <Link key={l.text} href={l.href} className={`mr-1 ${open ? "text-blue" : "text-muted"}`} onClick={(e) => e.stopPropagation()}>
            {l.text}
          </Link>
        ))}
      </div>

      {open ? (
        <>
          <div translate="no" className="break-words whitespace-pre-wrap">
            <Linkified text={p.text} links={p.links} event="video_description" />
          </div>

          <div className="mt-4">
            {p.chapters.length > 0 && <Chapters chapters={p.chapters} storyboard={p.storyboard} />}

            {p.course && <CourseSection course={p.course} videoId={p.videoId} now={p.now} />}

            {p.music && p.music.length > 0 && (
              <section className="py-4">
                <h2 className={HEADING}>Music</h2>
                <div className="no-scrollbar mt-1 flex gap-6 overflow-x-auto">
                  {p.music.map((song) => (
                    <Link key={song.id} href={`/source/${song.id}/shorts`} className="flex shrink-0 gap-4">
                      <TrackArt icon={48} className="size-[164px] rounded-lg" />
                      <div className="w-[160px] min-w-0">
                        <h3 translate="no" className="line-clamp-2 text-sm leading-5">{song.title}</h3>
                        {song.artist && <p translate="no" className="mt-0.5 truncate text-xs leading-[18px] text-muted">{song.artist}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {p.transcript && (
              <section className="py-4">
                <h2 className={HEADING}>Transcript</h2>
                <p className="mt-3 text-muted">Follow along using the transcript.</p>
                <button className={`${PILL} mt-4 text-blue hover:bg-blue-hover`} onClick={() => window.dispatchEvent(new CustomEvent("yt:transcript"))}>
                  Show transcript
                </button>
              </section>
            )}

            <section ref={section} className="pt-4 pb-8">
              <Link href={`/@${p.channel.handle}`} className="flex h-11 items-center gap-3">
                <Avatar src={p.channel.avatar} name={p.channel.name} size={36} />
                <div className="min-w-0">
                  <h3 translate="no" className="truncate text-xl leading-[26px] font-bold">{p.channel.name}</h3>
                  <div className="text-xs leading-[18px] text-muted">{formatSubscribers(p.channel.subscribers)}</div>
                </div>
              </Link>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/@${p.channel.handle}/videos`} className={`${PILL} hover:bg-chip-hover`}>
                  <VideosIcon className="mr-1.5 size-6" />
                  Videos
                </Link>
                <Link href={`/@${p.channel.handle}`} className={`${PILL} hover:bg-chip-hover`}>
                  <AboutIcon className="mr-1.5 size-6" />
                  About
                </Link>
                {p.channel.links.map((l) => (
                  <a key={l.url} href={leave(l.url, "Watch_SD_EP")} target="_blank" rel="nofollow" className={`${PILL} hover:bg-chip-hover`}>
                    <Icon name="link" className="mr-1.5" />
                    {l.title}
                  </a>
                ))}
              </div>
              {p.cards.length > 0 && <InfoCards videoId={p.videoId} cards={p.cards} owner={p.channel.name} />}
            </section>

            <section className="w-[318px] max-w-full">
              <h2 className={`${HEADING} py-2.5`}>Video details</h2>
              <Detail icon={<CalendarIcon />} label="Date" value={formatDate(p.premiere?.at ?? p.live?.startedAt ?? p.publishedAt)} />
              {p.live?.state === "live" ? (
                <Detail icon={<VideosIcon />} label="Viewers" value={(live?.id === p.live.videoId ? live.viewers : p.live.watching).toLocaleString("en-US")} />
              ) : (
                <Detail icon={<VideosIcon />} label="Views" value={p.views.toLocaleString("en-US")} />
              )}
              {p.likes != null && <Detail icon={<LikeIcon />} label="Likes" value={p.likes.toLocaleString("en-US")} />}
              {p.ageRestricted && <Detail icon={<InfoIcon />} label="Notice" value="Age-restricted video" />}
              {p.made && (
                <Detail
                  icon={<InfoIcon />}
                  label="How this was made"
                  value={MADE[p.made].title}
                  sheet={
                    <div className="w-[400px] px-4 py-3 max-[700px]:w-[302px]">
                      <h3 className="py-2.5 font-medium">{MADE[p.made].title}</h3>
                      <p>{madeText(p.made)}</p>
                    </div>
                  }
                />
              )}
              {p.music && p.music.length > 0 && (
                <Detail
                  icon={<SongIcon />}
                  label="Music"
                  value={`${p.music.length} song${p.music.length === 1 ? "" : "s"}`}
                  sheet={p.music.map((song) => (
                    <Link key={song.id} role="menuitem" href={`/source/${song.id}/shorts`} className="flex items-center gap-3 px-4 py-[7px] whitespace-nowrap hover:bg-hover">
                      <TrackArt icon={16} className="size-6 rounded-xs" />
                      <span className="min-w-0 flex-1">
                        <span translate="no" className="block leading-5">{song.title}</span>
                        {song.artist && <span translate="no" className="block text-xs leading-[18px] text-muted">{song.artist}</span>}
                      </span>
                      <ChevronRightIcon className="size-6" />
                    </Link>
                  ))}
                />
              )}
            </section>
          </div>

          <button className="mt-5 block font-medium" onClick={() => setOpen(false)}>
            Show less
          </button>
        </>
      ) : (
        <Snippet text={p.text} links={p.links} />
      )}
    </div>
  );
}
