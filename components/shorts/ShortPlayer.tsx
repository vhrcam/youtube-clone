"use client";

import type HlsType from "hls.js";
import Link from "next/link";
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { CollabAvatars, openCollaborators } from "@/components/channel/Collaborators";
import SubscribeButton from "@/components/channel/SubscribeButton";
import AdLink from "@/components/player/AdLink";
import { showAdInfo } from "@/components/player/ads";
import { type AudioLanguage, chooseAudio, openAudio } from "@/components/player/audio";
import { finishAtGap, skipGaps } from "@/components/player/hls";
import { FullscreenExitIcon, VolumeMutedIcon } from "@/components/player/icons";
import PaidPromotion from "@/components/player/PaidPromotion";
import Slider from "@/components/player/Slider";
import { useViewTracking } from "@/components/player/tracking";
import { useAdTracking } from "@/components/player/useAdTracking";
import { CollabSubscribe } from "@/components/watch/CollabOwner";
import { MoreVertIcon } from "@/components/watch/icons";
import type { Ad } from "@/lib/adTypes";
import { creditLine } from "@/lib/credits";
import type { Short } from "@/lib/shorts";
import { openReport } from "@/components/shell/ReportDialog";
import { FullscreenIcon, PauseIcon, PlayIcon, VolumeIcon } from "./icons";
import ShortCaptions from "./ShortCaptions";
import ShortMenu from "./ShortMenu";
import type { Me, Sound } from "./ShortsFeed";

const KEYFRAMES = `@keyframes bezel{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(2)}}`;

type MediaProps = {
  short: Short;
  active: boolean;
  sound: Sound;
  rate: number;
  subtitles: string | null;
  onElement: (el: HTMLVideoElement | null) => void;
  onHls: (hls: HlsType | null) => void;
  onLanguages: (languages: AudioLanguage[]) => void;
  onLanguage: (lang: string) => void;
  onBlocked: () => void;
  onPlaying: (playing: boolean) => void;
  onStarted: () => void;
};

function Media({ short, active, sound, rate, subtitles, onElement, onHls, onLanguages, onLanguage, onBlocked, onPlaying, onStarted }: MediaProps) {
  const media = useRef<HTMLVideoElement>(null);
  const player = useRef<HlsType | null>(null);
  const [ready, setReady] = useState(false);
  const blocked = useEffectEvent(onBlocked);
  const setHls = useEffectEvent((hls: HlsType | null) => onHls((player.current = hls)));
  const pickAudio = useEffectEvent(() => player.current && onLanguages(openAudio(player.current, short.audioLang)));
  const spoken = useEffectEvent(onLanguage);
  useViewTracking(media, short.ad ? "" : short.id, short.duration, { short: true, subtitles });
  useAdTracking(media, short.ad ?? null);

  useEffect(() => {
    const el = media.current!;
    let dead = false;
    let hls: HlsType | null = null;
    import("hls.js").then(({ default: Hls }) => {
      if (dead) return;
      if (Hls.isSupported()) {
        const instance = new Hls({ maxBufferLength: 12 });
        hls = instance;
        setHls(instance);
        instance.on(Hls.Events.MANIFEST_PARSED, () => pickAudio());
        instance.on(Hls.Events.AUDIO_TRACK_SWITCHING, (_, data) => spoken(data.lang ?? ""));
        finishAtGap(Hls, instance, el);
        skipGaps(Hls, instance, el);
        instance.loadSource(short.hls);
        instance.attachMedia(el);
      } else el.src = short.hls;
      setReady(true);
    });
    return () => {
      dead = true;
      hls?.destroy();
      setHls(null);
    };
  }, [short.hls]);

  useEffect(() => {
    const el = media.current!;
    el.muted = sound.muted;
    el.volume = sound.volume;
  }, [sound]);

  useEffect(() => {
    media.current!.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    const el = media.current!;
    if (!ready) return;
    if (!active) {
      el.pause();
      if (el.currentTime) el.currentTime = 0;
      return;
    }
    pickAudio();
    el.play().catch((e: DOMException) => {
      if (e.name !== "NotAllowedError" || el.muted) return;
      el.muted = true;
      blocked();
      el.play().catch(() => {});
    });
  }, [active, ready]);

  return (
    <video
      ref={(el) => {
        media.current = el;
        onElement(el);
      }}
      loop
      playsInline
      className="absolute inset-0 size-full object-contain"
      onPlaying={onStarted}
      onPlay={() => onPlaying(true)}
      onPause={() => onPlaying(false)}
    />
  );
}

const handle = (c: { handle: string }) => ({ name: `@${c.handle}` });

function Title({ text }: { text: string }) {
  const parts = text.split(/(#[\p{L}\p{N}_]+)/u);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <Link key={i} href={`/hashtag/${encodeURIComponent(p.slice(1).toLowerCase())}`} className="font-medium">
            {p}
          </Link>
        ) : (
          p
        ),
      )}
    </>
  );
}

function AdCard({ ad, onPause, onInfo }: { ad: Ad; onPause: () => void; onInfo: () => void }) {
  return (
    <div className="flex flex-col rounded-xl bg-[rgba(40,40,40,0.6)] p-4">
      <div className="flex items-start">
        <AdLink ad={ad} onFollow={onPause} className="flex min-w-0 flex-1 items-start">
          <Avatar src={ad.channel.avatar} name={ad.channel.name} size={40} />
          <span className="ml-3 min-w-0">
            <span translate="no" className="line-clamp-2 text-base leading-[22px]">{ad.title}</span>
            <span className="block truncate text-xs leading-[18px]">
              <span className="font-medium">Sponsored</span> · {ad.site}
            </span>
          </span>
        </AdLink>
        <button aria-label="My Ad Center" className="-mt-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10" onClick={onInfo}>
          <MoreVertIcon className="size-6" />
        </button>
      </div>
      <AdLink ad={ad} onFollow={onPause} className="mt-4 h-9 truncate rounded-full bg-[#065fd4] px-4 text-center text-sm leading-9 font-medium hover:bg-[#0556bf]">
        {ad.cta}
      </AdLink>
    </div>
  );
}

export const shortRatio = (short: Short, panelOpen: boolean) => (panelOpen ? 9 / 16 : Math.min(1, Math.max(9 / 16, short.width / short.height)));

type Props = {
  short: Short;
  overlayWidth: number | null;
  active: boolean;
  near: boolean;
  panelOpen: boolean;
  me: Me;
  sound: Sound;
  onSound: (sound: Sound, keep?: boolean) => void;
  rate: number;
  onRate: (rate: number) => void;
  caption: string | null;
  onCaption: (lang: string) => void;
  disliked: boolean;
  onDislike: () => void;
  onDescription: () => void;
  actions: ReactNode;
};

export default function ShortPlayer({ short, overlayWidth, active, near, panelOpen, me, sound, onSound, rate, onRate, caption, onCaption, disliked, onDislike, onDescription, actions }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLVideoElement | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hls = useRef<HlsType | null>(null);
  const [languages, setLanguages] = useState<AudioLanguage[]>([]);
  const [language, setLanguage] = useState("");
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [hover, setHover] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [bezel, setBezel] = useState<{ key: number; play: boolean } | null>(null);
  const [promo, setPromo] = useState(short.paidPromotion && !short.ad);
  const muted = sound.muted || sound.volume === 0;
  const own = me.channel?.id === short.channel.id;
  const captionTrack = short.ad || caption === "off" ? undefined : (short.captions.find((c) => c.lang === caption) ?? short.captions[0]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const el = media.current;
      if (el?.duration) bar.current?.style.setProperty("--p", String(el.currentTime / el.duration));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    if (active) return;
    bar.current?.style.setProperty("--p", "0");
    if (document.fullscreenElement && document.fullscreenElement === box.current) void document.exitFullscreen();
  }, [active]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(box.current && document.fullscreenElement === box.current));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    const el = media.current;
    if (!el) return;
    const play = el.paused;
    if (play) void el.play().catch(() => {});
    else el.pause();
    setBezel({ key: Date.now(), play });
  };

  const toggleMute = () => onSound(muted ? { muted: false, volume: sound.volume || 0.5 } : { ...sound, muted: true }, true);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen();
  };

  const seekAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = media.current;
    if (!el?.duration) return;
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    el.currentTime = f * el.duration;
    bar.current?.style.setProperty("--p", String(f));
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const target = e.target instanceof Element ? e.target : document.body;
    if (target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='dialog'], [role='menu']")) return;
    const k = e.key;
    if (k === "k" || k === "K" || (k === " " && target.tagName !== "BUTTON")) toggle();
    else if (k === "m" || k === "M") toggleMute();
    else if (k === "f" || k === "F") toggleFullscreen();
    else return;
    e.preventDefault();
  });

  useEffect(() => {
    if (!active) return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const controls = hover || !playing || volumeOpen;

  return (
    <div className="relative flex h-full">
      <div
        ref={box}
        className="relative h-full shrink-0 rounded-xl bg-black text-white select-none [&:fullscreen]:rounded-none"
        style={fullscreen ? undefined : overlayWidth === null ? { aspectRatio: shortRatio(short, panelOpen) } : { width: overlayWidth }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        <style href="yt-shorts-keyframes" precedence="default">
          {KEYFRAMES}
        </style>
        <div className="absolute inset-0 overflow-hidden rounded-[inherit]" onClick={toggle}>
          {!started && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={short.thumbnail} alt="" className="absolute inset-0 size-full object-contain" />
          )}
          {near && (
            <Media
              key={short.id}
              short={short}
              active={active}
              sound={sound}
              rate={rate}
              subtitles={captionTrack?.lang ?? null}
              onElement={(el) => void (media.current = el)}
              onHls={(instance) => void (hls.current = instance)}
              onLanguages={setLanguages}
              onLanguage={setLanguage}
              onBlocked={() => onSound({ ...sound, muted: true })}
              onPlaying={setPlaying}
              onStarted={() => setStarted(true)}
            />
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[120px] bg-linear-to-t from-black/40 to-transparent" />
          <div
            className="group/bar absolute inset-x-2 bottom-0 z-10 h-4 cursor-pointer touch-none"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              seekAt(e);
            }}
            onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seekAt(e)}
          >
            <div ref={bar} className="absolute inset-x-0 bottom-0 h-[3px] bg-white/30 transition-[height] duration-100 group-hover/bar:h-[5px]" style={{ "--p": 0 } as React.CSSProperties}>
              <div className="h-full bg-linear-to-r from-[#ff0033] from-80% to-[#ff2791]" style={{ width: "calc(var(--p) * 100%)" }} />
            </div>
          </div>
        </div>

        {bezel && (
          <div key={bezel.key} className="pointer-events-none absolute inset-0 grid place-items-center" onAnimationEnd={() => setBezel(null)}>
            <div className="grid size-[60px] animate-[bezel_0.5s_linear_forwards] place-items-center rounded-full bg-black/50">
              {bezel.play ? <PlayIcon className="size-9" /> : <PauseIcon className="size-9" />}
            </div>
          </div>
        )}

        {active && (
          <div
            className={`absolute inset-x-4 top-4 flex items-start justify-between transition-opacity duration-200 has-[[data-open]]:pointer-events-auto has-[[data-open]]:opacity-100 ${controls ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <div className="flex items-center gap-2">
              <button aria-label={playing ? "Pause (k)" : "Play (k)"} className="grid size-12 place-items-center rounded-full bg-black/30" onClick={toggle}>
                {playing ? <PauseIcon className="size-6" /> : <PlayIcon className="size-6" />}
              </button>
              <div className="flex h-12 items-center rounded-full bg-black/30" onPointerEnter={() => setVolumeOpen(true)} onPointerLeave={() => setVolumeOpen(false)}>
                <button aria-label={muted ? "Unmute (m)" : "Mute (m)"} className="grid size-12 place-items-center" onClick={toggleMute}>
                  {muted ? <VolumeMutedIcon className="size-6" /> : <VolumeIcon className="size-6" />}
                </button>
                <div className={`h-12 overflow-hidden transition-[width] duration-200 ${volumeOpen ? "w-[76px]" : "w-0"}`}>
                  <Slider label="Volume" className="w-[64px]" value={muted ? 0 : sound.volume} onChange={(v) => onSound({ muted: v === 0, volume: v }, true)} />
                </div>
              </div>
            </div>
            <div hidden={Boolean(short.ad)} className="flex items-center rounded-full bg-black/30">
              <ShortMenu
                signedIn={me.signedIn}
                disliked={disliked}
                rate={rate}
                fast={me.fast}
                captions={short.captions}
                caption={captionTrack?.lang ?? "off"}
                onCaption={onCaption}
                languages={languages}
                language={language}
                onLanguage={(lang) => chooseAudio(hls.current, lang)}
                onDescription={onDescription}
                onDislike={onDislike}
                onFullscreen={toggleFullscreen}
                onRate={onRate}
                onReport={() => openReport({ videoId: short.id })}
              />
              <button aria-label={fullscreen ? "Exit full screen (f)" : "Enter Full Screen (f)"} className="grid size-12 place-items-center" onClick={toggleFullscreen}>
                {fullscreen ? <FullscreenExitIcon className="size-6" /> : <FullscreenIcon className="size-6" />}
              </button>
            </div>
          </div>
        )}

        <div className={`absolute bottom-4 left-4 ${overlayWidth === null ? "right-4" : "right-[72px]"}`}>
          {captionTrack && active && started && <ShortCaptions key={captionTrack.url} url={captionTrack.url} media={media} aspect={short.width / short.height} />}
          {promo && active && started && <PaidPromotion className="mb-2 block" onDone={() => setPromo(false)} />}
          {short.ad ? (
            <AdCard ad={short.ad} onPause={() => media.current?.pause()} onInfo={() => showAdInfo(short.ad!, media.current)} />
          ) : (
            <>
              <div className="flex h-10 min-w-0 items-center">
                {short.collaborators ? (
                  <>
                    <CollabAvatars video={short} size={32} />
                    <button className="ml-2 truncate text-sm leading-5" onClick={() => openCollaborators(short.id)}>
                      {creditLine({ channel: handle(short.channel), collaborators: short.collaborators.map(handle) })}
                    </button>
                  </>
                ) : (
                  <>
                    <Link href={`/@${short.channel.handle}`} className="shrink-0" aria-label={short.channel.name}>
                      <Avatar src={short.channel.avatar} name={short.channel.name} size={32} />
                    </Link>
                    <Link translate="no" href={`/@${short.channel.handle}`} className="ml-2 truncate text-sm leading-5">
                      @{short.channel.handle}
                    </Link>
                  </>
                )}
                {!own && (
                  <div className="ml-2 shrink-0 [--chip-hover:rgba(255,255,255,0.3)] [--chip:rgba(255,255,255,0.2)] [&_button[aria-label^=Subscribed]]:text-white">
                    {short.collaborators ? (
                      <CollabSubscribe videoId={short.id} channelId={short.channel.id} initial={short.notify} />
                    ) : (
                      <SubscribeButton key={short.channel.id} channel={{ id: short.channel.id, name: short.channel.name }} initial={short.notify} signedIn={me.signedIn} kids={short.kids} size="lg" up />
                    )}
                  </div>
                )}
              </div>
              <p translate="no" className="mt-2 truncate text-sm leading-5" title={short.title}>
                <Title text={short.title} />
              </p>
            </>
          )}
        </div>
      </div>
      {actions}
    </div>
  );
}
