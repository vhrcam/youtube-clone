"use client";

import type HlsType from "hls.js";
import type { LevelDetails } from "hls.js";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { chapterAt } from "@/lib/chapters";
import { formatDuration } from "@/lib/format";
import { Icon } from "@/components/icons";
import Logo from "@/components/Logo";
import { BRAND } from "@/lib/brand";
import { parseCues, type Cue } from "@/lib/cues";
import { useLiveEvents } from "@/components/live/useLiveEvents";
import { useLiveViewer, usePremiere } from "@/components/live/useLiveViewer";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/watch/Modal";
import { offlineSource, storedFile } from "@/components/watch/downloads";
import { openProducts, openShare } from "@/components/watch/events";
import AdLayer, { AdBar } from "./AdLayer";
import { adStore, closeAds, openAds, watchBreaks } from "./ads";
import { type AudioLanguage, chooseAudio, firstCaption, openAudio } from "./audio";
import CaptionLines from "./CaptionLines";
import { captionBase, captionCss, type CaptionStyle, DEFAULT_STYLE, stepOption } from "./captionStyle";
import ContextMenu, { type ContextItem } from "./ContextMenu";
import { finishAtGap, skipGaps } from "./hls";
import { listStore } from "./list";
import EmbedTitle, { type EmbedChannel } from "./EmbedTitle";
import EndScreen from "./EndScreen";
import Watermark from "./Watermark";
import * as I from "./icons";
import MoreVideos, { EndWall, useMoreVideos } from "./MoreVideos";
import PaidPromotion from "./PaidPromotion";
import { usePremiereClock } from "./premiere";
import PremiereSlate from "./PremiereSlate";
import ProgressBar from "./ProgressBar";
import QuickActions from "./QuickActions";
import Quizzes from "./Quizzes";
import { stepQueue } from "./queue";
import SettingsMenu, { type Level, type Panel, type Sleep } from "./SettingsMenu";
import Slider from "./Slider";
import StatsForNerds, { debugInfo, newCpn } from "./StatsForNerds";
import ThanksBurst from "@/components/watch/ThanksBurst";
import { askToClose, keep, openMini, playerStore, setAmbient, setLive, setMedia, setRepeat, setTheater, stored, type PlayerVideo } from "./store";
import { fromAd, useViewTracking } from "./tracking";
import UpNext from "./UpNext";

const SEEK_KEYS = /^([jJlL0-9,.<>]|ArrowLeft|ArrowRight|Home|End)$/;
const CAPTION_KEYS = /^[cCoOwW+=_-]$/;
const TAIL = 30;

const KEYFRAMES = `@keyframes bezel{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(2)}}@keyframes bezelText{0%,70%{opacity:1}to{opacity:0}}`;

const liveHead = (el: HTMLVideoElement, hls: HlsType | null) => hls?.liveSyncPosition ?? (el.seekable.length ? el.seekable.end(el.seekable.length - 1) : 0);

function waitAtEdge(hls: HlsType, el: HTMLVideoElement) {
  const { streamController } = hls as unknown as { streamController: { synchronizeToLiveEdge(details: LevelDetails): void } };
  const sync = streamController.synchronizeToLiveEdge.bind(streamController);
  streamController.synchronizeToLiveEdge = (details) => {
    if (el.currentTime <= details.edge) sync(details);
  };
}

type Graph = { src: MediaElementAudioSourceNode; eq: BiquadFilterNode; comp: DynamicsCompressorNode };

let audioCtx: AudioContext | null = null;
const graphs = new WeakMap<HTMLMediaElement, Graph>();

function graphFor(el: HTMLMediaElement) {
  audioCtx ??= new AudioContext();
  let graph = graphs.get(el);
  if (!graph) {
    const eq = audioCtx.createBiquadFilter();
    eq.type = "peaking";
    eq.frequency.value = 2500;
    eq.Q.value = 0.8;
    graph = { src: audioCtx.createMediaElementSource(el), eq, comp: audioCtx.createDynamicsCompressor() };
    graphs.set(el, graph);
  }
  return { ctx: audioCtx, ...graph };
}

export type Embed = {
  controls: boolean;
  keyboard: boolean;
  fullscreen: boolean;
  privacy: boolean;
  channel: EmbedChannel;
  end: number | null;
  prev: (() => void) | null;
  next: (() => void) | null;
  sound: () => { volume: number; muted: boolean };
  onSeek: () => void;
  onEnded: () => boolean;
  onBlocked: (error: unknown) => void;
};

function nextJump(heat: PlayerVideo["heat"], time: number, duration: number) {
  if (!heat || !duration) return null;
  const v = heat.values;
  for (let i = Math.max(1, Math.floor((time / duration) * v.length) + 1); i < v.length - 1; i++) {
    const at = (i / v.length) * duration;
    if (v[i] >= 0.6 && v[i - 1] < 0.6 && at - time >= 5) return at;
  }
  return null;
}

export default function Player({ video, mini, embed }: { video: PlayerVideo; mini: boolean; embed?: Embed }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLVideoElement>(null);
  const adMedia = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const miniBar = useRef<HTMLDivElement>(null);
  const hls = useRef<HlsType | null>(null);
  const hideTimer = useRef(0);
  const sampleTimer = useRef(0);
  const resumeAfterScrub = useRef(false);
  const { theater, ambient, range, repeat, queue, mini: docked } = useSyncExternalStore(playerStore.subscribe, playerStore.get, playerStore.get);
  const queued = queue.findIndex((q) => q.id === video.id);
  const nav = useSyncExternalStore(listStore.subscribe, listStore.get, () => null);
  const listNav = nav?.videoId === video.id ? nav : null;
  const goPrev = embed ? embed.prev : listNav?.prev ? () => router.push(listNav.prev!) : null;
  const goNext = embed ? embed.next : listNav?.next ? () => router.push(listNav.next!) : null;
  const ads = useSyncExternalStore(adStore.subscribe, adStore.get, adStore.server);
  const ad = ads.videoId === video.id ? ads.pod[ads.index] : undefined;

  const [playing, setPlaying] = useState(false);
  const [adPlaying, setAdPlaying] = useState(false);
  const [adClock, setAdClock] = useState({ id: "", time: 0 });
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [time, setTime] = useState(video.start);
  const [duration, setDuration] = useState(video.duration);
  const [volume, setVolume] = useState(() => stored("player-volume", 1));
  const [muted, setMuted] = useState(() => stored("player-muted", false));
  const [rate, setRate] = useState(1);
  const [levels, setLevels] = useState<Level[]>([]);
  const [level, setLevel] = useState(-1);
  const [autoLevel, setAutoLevel] = useState(-1);
  const [languages, setLanguages] = useState<AudioLanguage[]>([]);
  const [language, setLanguage] = useState("");
  const [head, setHead] = useState({ at: 0, slack: 9 });
  const [following, setFollowing] = useState(true);
  const [wasLive] = useState(Boolean(video.live));
  const [over, setOver] = useState(false);
  const [initial] = useState({ start: video.start, duration: video.duration, audioLang: video.audioLang });
  const [caption, setCaption] = useState<string | null>(() => {
    const lang = stored<string | null>("player-captions", null);
    if (video.captions.some((c) => c.lang === lang)) return lang;
    if (!video.captionsAlways && !stored("player-captions-always", false)) return null;
    const auto = video.captionsAlways || stored("player-captions-auto", false);
    return firstCaption(video.captions, auto)?.lang ?? null;
  });
  const [cues, setCues] = useState<Cue[]>([]);
  const [captionTo, setCaptionTo] = useState(() => stored<AudioLanguage | null>("player-captions-to", null));
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>(() => ({ ...DEFAULT_STYLE, ...stored<Partial<CaptionStyle>>("player-caption-style", {}) }));
  const [sample, setSample] = useState(false);
  const [aspect, setAspect] = useState(16 / 9);
  const [active, setActive] = useState(true);
  const [overControls, setOverControls] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const boxed = Boolean(embed);
  const [bezel, setBezel] = useState<{ key: number; icon?: ReactNode; text?: string } | null>(null);
  const [remaining, setRemaining] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [sleep, setSleep] = useState<Sleep>(null);
  const [timesUp, setTimesUp] = useState(0);
  const [stable, setStable] = useState(() => stored("player-stable-volume", true));
  const [boost, setBoost] = useState(() => stored("player-voice-boost", false));
  const [autoplay, setAutoplay] = useState(() => stored("player-autoplay", true));
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [tip, setTip] = useState<{ text: string; x: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [scrubbing, setScrubbing] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const [loop, setLoop] = useState(false);
  const [nerds, setNerds] = useState(false);
  const [burst, setBurst] = useState<{ key: number; amount: number } | null>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [promo, setPromo] = useState<"waiting" | "shown" | "done">(video.paidPromotion ? "waiting" : "done");
  const [cpn] = useState(newCpn);
  const born = useRef(0);
  const lastActive = useRef(0);
  const menuClosed = useRef(0);
  const closeMenu = useCallback((outside: boolean) => {
    if (outside) menuClosed.current = performance.now();
    setMenuAt(null);
  }, []);

  const live = Boolean(video.live);
  const fromLive = /\/live\//.test(video.hls);
  const { status, viewers } = useLiveViewer(video.id, live, video.watching ?? 0);
  if (wasLive && !over && (ended || (video.dvr && (status === "ended" || !live)))) setOver(true);
  const isLive = wasLive && !over;
  const rewind = isLive && Boolean(video.dvr);
  const premiereAt = video.premiere?.at ?? null;
  const { now: clock, phase } = usePremiereClock(premiereAt, video.duration, Date.now, 500);
  const scheduled = Boolean(video.premiere?.stream);
  const held = scheduled || phase === "upcoming";
  const premiering = !scheduled && phase === "premiering";
  const edge = premiereAt == null ? 0 : Math.min(video.duration, Math.max(0, (clock - premiereAt) / 1000));
  const presence = usePremiere(video.id, held || premiering, video.watching ?? 0);
  useLiveEvents([`live:${video.id}`], (event) => /^(started|replay|reconnected)$/.test(event) && router.refresh(), scheduled || (fromLive && !isLive));
  const on = ad ? adPlaying : playing;
  const adTime = ad && adClock.id === ad.id ? adClock.time : 0;
  const notice = ads.next && !ads.held ? Math.ceil(ads.next.at - time) : 0;
  const atEdge = isLive ? following && head.at - time < head.slack : playing && edge - time < 4;
  const total = isLive ? (atEdge || !rewind ? time : head.at) : premiering ? Math.max(edge, 1) : duration;
  const sound = embed?.sound;
  const show = !mini && !held && embed?.controls !== false && (active || !on || overControls || panel !== null || scrubbing);
  const chapter = chapterAt(video.chapters, time);
  const upNext = ended && autoplay && !cancelled && Boolean(video.next) && !listNav;
  const stops = !mini && !embed && !ad && !held && !isLive;
  const grid = useMoreVideos(root, video.id, fullscreen && !mini && !embed && !ad && !held && !ended, stops && duration > 0 && time > duration - 20, () => setPanel(null));
  const wall = stops && ended && !upNext && !video.endscreen?.elements.length ? grid.list : null;
  const covered = grid.open || grid.scrolling;
  const jumpTo = video.jump && !mini && !embed ? nextJump(video.heat, time, duration) : null;

  useViewTracking(media, video.id, live ? 0 : initial.duration, { anon: embed?.privacy ? cpn : undefined, subtitles: caption && (captionTo?.lang ?? caption) });
  const lines = caption ? cues.filter((c) => c.start <= time && time < c.end) : [];

  const begin = useEffectEvent((el: HTMLVideoElement) => {
    if (adStore.get().held || (mini && video.kids)) return;
    el.play().catch((error: unknown) => {
      setWaiting(false);
      embed?.onBlocked(error);
    });
  });

  useEffect(() => {
    const el = media.current!;
    let instance: HlsType | undefined;
    let cancelled = false;
    let retry = 0;
    setMedia(el);
    const { volume, muted } = sound?.() ?? { volume: stored("player-volume", 1), muted: stored("player-muted", false) };
    el.volume = volume;
    el.muted = muted;
    if (held) return () => setMedia(null);
    const behind = premiereAt == null ? -1 : (Date.now() - premiereAt) / 1000;
    const start = behind >= 0 && behind < initial.duration ? behind : initial.start > 0 && initial.start < initial.duration - 5 ? initial.start : 0;
    let local: Awaited<ReturnType<typeof offlineSource>> = null;
    Promise.all([import("hls.js"), video.offline ? offlineSource(video.offline, video.id).catch(() => null) : null]).then(([{ default: Hls }, stored]) => {
      local = stored;
      if (cancelled) return local?.revoke();
      if (Hls.isSupported()) {
        const from = !fromLive && start > initial.duration - TAIL ? Math.max(0, initial.duration - TAIL) : start;
        const player = new Hls(fromLive ? { startPosition: start || -1, backBufferLength: 90 } : { startPosition: from });
        if (from < start) player.once(Hls.Events.FRAG_BUFFERED, () => (el.currentTime = start));
        instance = player;
        hls.current = player;
        instance.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
          setLevels(data.levels.map((l, index) => ({ height: l.height, fps: Math.round(l.frameRate), index })).sort((a, b) => b.height - a.height));
          setLanguages(openAudio(player, initial.audioLang));
        });
        instance.on(Hls.Events.AUDIO_TRACK_SWITCHING, (_, data) => setLanguage(data.lang ?? ""));
        instance.on(Hls.Events.LEVEL_SWITCHED, (_, data) => setAutoLevel(data.level));
        finishAtGap(Hls, player, el);
        skipGaps(Hls, player, el);
        if (fromLive) {
          waitAtEdge(player, el);
          player.on(Hls.Events.ERROR, (_, data) => {
            if (!data.fatal) return;
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) return player.recoverMediaError();
            window.clearTimeout(retry);
            retry = window.setTimeout(() => (player.levels.length ? player.startLoad() : player.loadSource(video.hls)), 2000);
          });
        }
        instance.loadSource(local?.url ?? video.hls);
        instance.attachMedia(el);
      } else {
        el.src = video.hls;
        if (start) el.addEventListener("loadedmetadata", () => (el.currentTime = start), { once: true });
      }
      begin(el);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(retry);
      instance?.destroy();
      local?.revoke();
      hls.current = null;
      setMedia(null);
    };
  }, [video.hls, fromLive, video.id, video.offline, initial, held, premiereAt, sound]);

  useEffect(() => {
    const el = media.current!;
    openAds(video.id, (video.adBreaks ?? []).filter((at) => at > Math.max(initial.start, el.currentTime)), Boolean(video.adBreaks) && !over && !el.played.length && !fromAd(video.id));
    return closeAds;
  }, [video.id, video.adBreaks, initial, over]);

  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => {
      const el = media.current!;
      const at = liveHead(el, hls.current);
      if (!at) return;
      setHead({ at, slack: 2 * (hls.current?.latestLevelDetails?.targetduration ?? 4) + 1 });
      setTime(el.currentTime);
      if (at - el.currentTime >= 1) return;
      setFollowing(true);
      if (el.playbackRate > 1) el.playbackRate = 1;
    }, 250);
    return () => clearInterval(timer);
  }, [isLive]);

  useEffect(() => {
    if (!over) return;
    if (!video.dvr) hls.current?.loadSource(video.hls);
    router.refresh();
  }, [over, video.dvr, video.hls, router]);

  useEffect(() => {
    if (live) setLive({ id: video.id, status, viewers });
    else if (held || premiering) setLive({ id: video.id, status: "live", viewers: presence.viewers });
  }, [live, held, premiering, video.id, status, viewers, presence.viewers]);

  const asleep = mini && docked && Boolean(video.kids);
  useEffect(() => {
    if (!asleep) return;
    const el = adMedia.current ?? media.current!;
    el.pause();
    toast("Miniplayer is off for videos made for kids. Tap play to resume");
    return () => {
      if (el.isConnected) void el.play().catch(() => {});
    };
  }, [asleep]);

  const present = live || held || premiering;
  useEffect(() => {
    if (present) return () => setLive(null);
  }, [present]);

  useEffect(() => {
    if (premiering && media.current) media.current.playbackRate = 1;
  }, [premiering]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const t = String(media.current?.currentTime ?? 0);
      bar.current?.style.setProperty("--t", t);
      miniBar.current?.style.setProperty("--t", t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    const track = video.captions.find((c) => c.lang === caption);
    if (!track) return;
    const stop = new AbortController();
    const { signal } = stop;
    (video.offline ? storedFile(video.offline, video.id, `captions/${track.lang}`).catch(() => null) : Promise.resolve(null))
      .then((blob) => blob?.text() ?? fetch(track.url).then((r) => r.text()))
      .then(async (text) => {
        if (signal.aborted) return;
        const list = parseCues(text);
        setCues(list);
        if (!captionTo) return;
        const { translateCues } = await import("@/lib/subtitleTranslation");
        const done = await translateCues(list, track.lang, captionTo.lang, { at: media.current?.currentTime, signal, onPart: setCues });
        if (!signal.aborted) setCues(done);
      })
      .catch(() => captionTo && !signal.aborted && toast("Couldn't translate the subtitles"));
    return () => stop.abort();
  }, [caption, captionTo, video.captions, video.offline, video.id]);

  useEffect(() => {
    const el = media.current;
    if (!el || (!stable && !boost && !graphs.has(el))) return;
    const { ctx, src, eq, comp } = graphFor(el);
    eq.gain.value = boost ? 6 : 0;
    src.connect(eq);
    if (stable) {
      eq.connect(comp);
      comp.connect(ctx.destination);
    } else eq.connect(ctx.destination);
    void ctx.resume();
    return () => {
      src.disconnect();
      eq.disconnect();
      comp.disconnect();
    };
  }, [stable, boost]);

  useEffect(() => {
    if (!sleep || sleep === "end") return;
    const timer = setTimeout(() => {
      (adMedia.current ?? media.current)?.pause();
      setSleep(null);
      setTimesUp(sleep.minutes);
    }, sleep.end - Date.now());
    return () => clearTimeout(timer);
  }, [sleep]);

  useEffect(() => {
    born.current = lastActive.current = performance.now();
    const el = root.current!;
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === (boxed ? el.parentElement : document.documentElement)));
    const observer = new ResizeObserver(([entry]) => {
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
      onFullscreen();
    });
    observer.observe(el);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      observer.disconnect();
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [boxed]);

  useEffect(() => {
    const onThanks = (e: Event) => {
      const { videoId, item } = (e as CustomEvent<{ videoId: string; item: { superAmount: number | null } }>).detail;
      if (videoId === video.id && item.superAmount) setBurst({ key: Date.now(), amount: item.superAmount });
    };
    window.addEventListener("yt:super-thanks", onThanks);
    return () => window.removeEventListener("yt:super-thanks", onThanks);
  }, [video.id]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: video.title,
      artist: video.channel.name,
      artwork: video.poster ? [{ src: video.poster, sizes: "1280x720", type: "image/jpeg" }] : [],
    });
  }, [video]);

  const flash = (icon?: ReactNode, text?: string) => setBezel({ key: Date.now(), icon, text });

  const target = () => adMedia.current ?? media.current!;

  const lastTime = (el: HTMLVideoElement) => (isLive ? Math.max(head.at, el.currentTime) : premiering ? edge : el.duration || duration);

  const toLive = () => {
    const el = media.current!;
    const at = liveHead(el, hls.current);
    if (at > el.currentTime) el.currentTime = at;
    setFollowing(true);
  };

  const play = () => {
    void audioCtx?.resume();
    if (isLive && !rewind) toLive();
    if (!ads.held || ad) void target().play().catch(() => {});
  };

  const expand = () => router.push(`/watch?v=${video.id}`);

  const toggle = () => {
    if (asleep) return expand();
    const el = target();
    if (el.paused || el.ended) {
      play();
      flash(<I.PlayIcon />);
    } else {
      el.pause();
      flash(<I.PauseIcon />);
    }
  };

  const tap = () => {
    if (mini || held || performance.now() - menuClosed.current < 400) return;
    if (panel) setPanel(null);
    else toggle();
  };

  const moveTo = (t: number) => {
    bar.current?.style.setProperty("--t", String(t));
    miniBar.current?.style.setProperty("--t", String(t));
    setTime(t);
  };

  const seek = (t: number) => {
    const el = media.current!;
    const end = lastTime(el);
    embed?.onSeek();
    el.currentTime = Math.max(0, Math.min(t, end));
    if (isLive) setFollowing(end - t < 2);
    if (ended && t < end) play();
    moveTo(el.currentTime);
  };

  const changeVolume = (value: number) => {
    const el = media.current!;
    el.volume = Math.min(1, Math.max(0, value));
    el.muted = el.volume === 0;
  };

  const toggleMute = () => {
    const el = media.current!;
    if (el.muted || el.volume === 0) {
      el.muted = false;
      if (el.volume === 0) el.volume = 0.5;
    } else el.muted = true;
    flash(el.muted ? <I.VolumeMutedIcon /> : <I.VolumeHighIcon />);
  };

  const chooseCaption = (lang: string | null, to: AudioLanguage | null = null) => {
    setCaption(lang);
    setCaptionTo(to);
    keep("player-captions-to", to);
    if (lang) keep("player-captions", lang);
    else localStorage.removeItem("player-captions");
  };

  const toggleCaptions = () => {
    if (!video.captions.length) return;
    const last = stored<string | null>("player-captions-last", null);
    const next = caption ? null : (video.captions.find((c) => c.lang === last) ?? firstCaption(video.captions, true)!).lang;
    if (caption) keep("player-captions-last", caption);
    chooseCaption(next, captionTo);
  };

  const styleCaptions = (patch: Partial<CaptionStyle> | null, preview: number) => {
    const next = patch ? { ...captionStyle, ...patch } : DEFAULT_STYLE;
    setCaptionStyle(next);
    keep("player-caption-style", next);
    setSample(true);
    window.clearTimeout(sampleTimer.current);
    sampleTimer.current = window.setTimeout(() => setSample(false), preview);
  };

  const toggleFullscreen = () => {
    if (embed && !embed.fullscreen) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void (boxed ? root.current?.parentElement : document.documentElement)?.requestFullscreen();
  };

  const goMini = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    openMini();
    const nav = (window as Window & { navigation?: { entries(): { url: string | null }[]; currentEntry: { index: number } | null } }).navigation;
    const prev = nav?.currentEntry ? nav.entries()[nav.currentEntry.index - 1]?.url : null;
    const back = prev ? new URL(prev) : null;
    if (back && back.origin === location.origin && back.pathname !== "/watch") router.back();
    else router.push("/");
  };

  const offerPremium = (text: string) => toast(text, { action: { label: "Get Premium", onClick: () => router.push("/premium") } });

  const changeRate = (r: number) => {
    const el = media.current!;
    el.playbackRate = r;
  };

  const dismissTimer = useCallback(() => setTimesUp(0), []);
  const addTime = () => {
    setSleep({ end: Date.now() + timesUp * 60000, minutes: timesUp });
    play();
  };

  const wake = () => {
    lastActive.current = performance.now();
    setActive(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setActive(false), 3000);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target instanceof Element ? e.target : document.body;
    const chapterKey = (/Mac/.test(navigator.platform) ? e.altKey : e.ctrlKey) && /^Arrow(Left|Right)$/.test(e.key);
    if (e.metaKey || ((e.ctrlKey || e.altKey) && !chapterKey) || e.defaultPrevented) return;
    if (target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='dialog']")) return;
    const el = media.current;
    if (!el) return;
    const focused = target === document.body || Boolean(root.current?.contains(target));
    const end = lastTime(el);
    const k = e.key;
    if (((isLive && !rewind) || ads.held) && SEEK_KEYS.test(k)) return;
    if (ads.held && CAPTION_KEYS.test(k)) return;
    if (held && !/^[fFtTiI]$/.test(k)) return;
    if (embed && (!embed.keyboard || /^[tTiI]$/.test(k))) return;
    if (premiering && (k === "<" || k === ">")) return;
    let handled = true;
    const jump = chapterKey && k === "ArrowRight" && video.jump ? nextJump(video.heat, el.currentTime, end) : null;
    if (jump != null) {
      seek(jump);
      flash(undefined, "Jump ahead");
    } else if (e.shiftKey && (k === "N" || k === "P")) {
      if (embed) (k === "N" ? goNext : goPrev)?.();
      else if (!stepQueue(k === "N" ? 1 : -1, router.push)) {
        const to = k === "N" ? (listNav ? listNav.next : video.next ? `/watch?v=${video.next.id}` : null) : listNav?.prev;
        if (to) router.push(to);
      }
    } else if (k === "k" || k === "K" || (k === " " && focused && target.tagName !== "BUTTON")) toggle();
    else if (k === "j" || k === "J") {
      seek(el.currentTime - 10);
      flash(undefined, "-10 seconds");
    } else if (k === "l" || k === "L") {
      seek(el.currentTime + 10);
      flash(undefined, "+10 seconds");
    } else if (chapterKey) {
      if (!video.chapters.length) return;
      const i = chapterAt(video.chapters, el.currentTime);
      const target = k === "ArrowRight" ? video.chapters[i + 1] : el.currentTime - video.chapters[i].start > 3 ? video.chapters[i] : video.chapters[i - 1];
      if (target) seek(target.start);
    } else if (k === "ArrowLeft") {
      seek(el.currentTime - 5);
      flash(undefined, "-5 seconds");
    } else if (k === "ArrowRight") {
      seek(el.currentTime + 5);
      flash(undefined, "+5 seconds");
    } else if ((k === "ArrowUp" || k === "ArrowDown") && focused && !mini) {
      changeVolume((el.muted ? 0 : el.volume) + (k === "ArrowUp" ? 0.05 : -0.05));
      flash(undefined, `${Math.round(el.volume * 100)}%`);
    } else if (k === "Home") seek(0);
    else if (k === "End") seek(end);
    else if (/^[0-9]$/.test(k)) seek((end * Number(k)) / 10);
    else if ((k === "," || k === ".") && el.paused) seek(el.currentTime + (k === "," ? -1 / 30 : 1 / 30));
    else if (k === "<" || k === ">") {
      const r = Math.min(video.fast ? 4 : 2, Math.max(0.25, el.playbackRate + (k === ">" ? 0.25 : -0.25)));
      changeRate(r);
      flash(undefined, `${r}x`);
    } else if (k === "m" || k === "M") toggleMute();
    else if ((k === "f" || k === "F") && !mini) toggleFullscreen();
    else if ((k === "t" || k === "T") && !mini && !fullscreen) setTheater(!theater);
    else if ((k === "v" || k === "V") && grid.ready) {
      if (!e.repeat) grid.toggle();
    } else if (k === "i" || k === "I") {
      if (mini) expand();
      else goMini();
    } else if ((k === "c" || k === "C") && video.captions.length) {
      toggleCaptions();
      flash(<I.CaptionsIcon />);
    } else if (/^[+=\-_oOwW]$/.test(k) && caption) {
      const option = /^[oO]$/.test(k) ? "textOpacity" : /^[wW]$/.test(k) ? "windowOpacity" : "fontSizeIncrement";
      const value = stepOption(captionStyle, option, k === "-" || k === "_" ? -1 : 1, option !== "fontSizeIncrement");
      if (value !== undefined) styleCaptions({ [option]: value }, 1000);
    } else if (k === "Escape" && mini && !document.querySelector(":popover-open")) askToClose();
    else handled = false;
    if (handled) {
      e.preventDefault();
      if (!mini) wake();
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const copy = (text: string) => void navigator.clipboard?.writeText(text).catch(() => {});
  const attr = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  const contextItems: ContextItem[] = menuAt
    ? [
        ...(isLive || premiering || held ? [] : [{ label: "Loop", icon: <I.LoopIcon />, checked: loop }]),
        ...(embed ? [] : [{ label: "Miniplayer", icon: <I.MiniplayerIcon /> }]),
        { label: "Copy video URL", icon: <I.LinkIcon /> },
        ...(isLive || held ? [] : [{ label: "Copy video URL at current time", icon: <I.LinkIcon /> }]),
        ...(video.embeddable === false ? [] : [{ label: "Copy embed code", icon: <I.EmbedIcon /> }]),
        { label: "Copy debug info", icon: <I.DebugIcon /> },
        ...(embed ? [] : [{ label: "Troubleshoot playback issue", icon: <I.TroubleshootIcon /> }]),
        { label: "Stats for nerds", icon: <I.StatsIcon /> },
      ]
    : [];

  const pick = (label: string) => {
    const el = media.current;
    const page = `${location.origin}/watch?v=${video.id}`;
    if (label === "Loop") setLoop(!loop); else if (label === "Miniplayer") goMini();
    else if (label === "Copy video URL") copy(page);
    else if (label === "Copy video URL at current time") copy(`${page}&t=${Math.floor(el?.currentTime ?? 0)}`);
    else if (label === "Copy embed code")
      copy(
        `<iframe width="${Math.round(size.w)}" height="${Math.round(size.h)}" src="${location.origin}/embed/${video.id}" title="${attr(video.title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`,
      );
    else if (label === "Copy debug info" && el) copy(debugInfo({ el, hls: hls.current, videoId: video.id, cpn, born: born.current, lastActive: lastActive.current, fullscreen }));
    else if (label === "Troubleshoot playback issue") openFeedback();
    else if (label === "Stats for nerds") setNerds(true);
  };

  const finish = () => {
    if (range) {
      seek(range.start);
      play();
      return;
    }
    if (repeat) {
      seek(repeat.start);
      play();
      return;
    }
    if (queue.length && stepQueue(1, router.push)) return;
    if (listNav?.next && !mini) {
      router.push(listNav.next);
      return;
    }
    if (embed?.onEnded()) return;
    setEnded(true);
    setPlaying(false);
    if (sleep === "end") setSleep(null);
  };

  const captions = captionCss(captionStyle, captionBase(size.w, size.h, aspect));
  const captionLines = lines.length ? lines.flatMap((c) => c.text.split("\n")) : sample ? ["Captions look like this"] : [];
  const tracks = ad ? [] : video.captions;
  const frameWidth = size.w >= 1300 ? 320 : size.w >= 640 ? 242 : 158;
  const compact = size.w > 0 && size.w <= 525;
  const ctl = compact ? "w-8" : "w-12";
  const tipFor = (e: React.PointerEvent) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>("[data-tip]");
    if (!button || !root.current) return setTip(null);
    const r = button.getBoundingClientRect();
    const box = root.current.getBoundingClientRect();
    setTip({ text: button.dataset.tip!, x: r.left + r.width / 2 - box.left });
  };

  return (
    <div
      ref={root}
      data-player=""
      tabIndex={-1}
      className={`group/player absolute inset-0 overflow-hidden bg-black font-sans text-white outline-none select-none ${!mini && !show && !grid.open ? "cursor-none" : ""}`}
      onMouseMove={() => !mini && wake()}
      onMouseLeave={() => {
        window.clearTimeout(hideTimer.current);
        setActive(false);
      }}
      onContextMenu={(e) => {
        if (mini || menuAt) return setMenuAt(null);
        e.preventDefault();
        const r = root.current!.getBoundingClientRect();
        setPanel(null);
        setMenuAt({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
    >
      <style href="yt-player-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <video
        ref={media}
        className="absolute inset-0 size-full"
        poster={video.poster || undefined}
        loop={loop}
        playsInline
        onClick={tap}
        onDoubleClick={() => !mini && toggleFullscreen()}
        onPlay={() => {
          if (promo === "waiting") setPromo("shown");
          setPlaying(true);
          setEnded(false);
          setCancelled(false);
        }}
        onPause={() => setPlaying(false)}
        onPlaying={() => setWaiting(false)}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onEnded={finish}
        onEmptied={() => moveTo(0)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration || video.duration)}
        onLoadedMetadata={(e) => {
          setAspect(e.currentTarget.videoWidth / e.currentTarget.videoHeight || 16 / 9);
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (range && !scrubbing && (t >= range.end || t < range.start - 0.5)) {
            seek(range.start);
            return;
          }
          if (repeat && !scrubbing && (t >= repeat.end || t < repeat.start - 0.5)) {
            if (t >= repeat.end && t < repeat.end + 1 && !e.currentTarget.paused) {
              seek(repeat.start);
              return;
            }
            setRepeat(null);
          }
          moveTo(t);
          if (embed?.end != null && t >= embed.end && !e.currentTarget.paused) {
            e.currentTarget.pause();
            finish();
            return;
          }
          if (!e.currentTarget.paused) watchBreaks(t);
        }}
        onProgress={(e) => {
          const b = e.currentTarget.buffered;
          const t = e.currentTarget.currentTime;
          let end = 0;
          for (let i = 0; i < b.length; i++) if (b.start(i) <= t + 1) end = Math.max(end, b.end(i));
          bar.current?.style.setProperty("--b", String(end));
        }}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
          if (embed) return;
          keep("player-volume", e.currentTarget.volume);
          keep("player-muted", e.currentTarget.muted);
        }}
        onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
      />

      {captionLines.length > 0 && !covered && (
        <div
          className="pointer-events-none absolute inset-x-[2%] flex justify-center text-center leading-[normal] transition-[bottom] duration-200"
          style={{ bottom: size.h * 0.02 + (show ? 70 : 0) }}
        >
          <CaptionLines lines={captionLines} css={captions} />
        </div>
      )}

      {ad && (
        <AdLayer
          key={ad.id}
          ad={ad}
          index={ads.index}
          count={ads.pod.length}
          time={adTime}
          next={video.poster}
          show={show}
          mini={mini}
          small={size.w < 480}
          edge={mini || size.w < 480 ? 12 : 22}
          volume={volume}
          muted={muted}
          onElement={(el) => void (adMedia.current = el)}
          onStart={() => setPanel(null)}
          onPlaying={setAdPlaying}
          onTime={(t) => setAdClock({ id: ad.id, time: t })}
          onTap={tap}
          onFullscreen={toggleFullscreen}
        />
      )}

      {notice > 0 && notice <= 5 && playing && !mini && (
        <div
          className="pointer-events-none absolute right-0 min-w-20 bg-black/40 px-5 text-center text-base leading-[52px] transition-[bottom] duration-200 [text-shadow:0_0_4px_rgba(0,0,0,0.75)]"
          style={{ bottom: show ? 86 : 25 }}
        >
          {ads.next!.ads.length > 1 ? "Ads" : "Ad"} in {notice}
        </div>
      )}

      {held && (
        <PremiereSlate
          videoId={video.id}
          at={premiereAt}
          now={clock}
          reminder={video.premiere!.reminder}
          stream={scheduled ? video.channel.name : null}
          size={size}
          mini={mini}
        />
      )}

      {waiting && !ended && !held && !ad && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 size-16 -translate-1/2">
          <svg viewBox="0 0 64 64" className="size-full animate-spin [animation-duration:1.2s]">
            <circle cx="32" cy="32" r="26" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeDasharray="120 200" />
          </svg>
        </div>
      )}

      {bezel && (
        <div
          key={bezel.key}
          className="pointer-events-none absolute inset-0 grid place-items-center"
          onAnimationEnd={() => setBezel(null)}
        >
          {bezel.icon ? (
            <div className="grid size-[52px] animate-[bezel_0.5s_linear_forwards] place-items-center rounded-full bg-black/50 [&>svg]:size-9">
              {bezel.icon}
            </div>
          ) : (
            <div className="absolute top-[10%] animate-[bezelText_0.9s_linear_forwards] rounded-[3px] bg-black/50 px-3 py-2 text-[18px] leading-[22px]">
              {bezel.text}
            </div>
          )}
        </div>
      )}

      {!mini && !ad && !held && !covered && Boolean(video.products) && (show || time < 8) && (
        <button
          className="absolute left-3 z-10 flex h-9 items-center gap-1.5 rounded-full bg-black/60 pr-3.5 pl-2.5 text-sm font-medium transition-[bottom] duration-200 hover:bg-black/80"
          style={{ bottom: show ? 72 : 16 }}
          onClick={() => openProducts(video.id)}
        >
          <Icon name="shopping" size={20} />
          View products
        </button>
      )}

      {video.watermark && !covered && !mini && !ad && !embed && !isLive && !held && !ended && time >= video.watermark.from && (
        <Watermark data={video.watermark} bottom={show ? (fullscreen ? 132 : 76) : 16} size={Math.round(Math.min(56, Math.max(32, size.w / 24)))} />
      )}

      {video.endscreen && !covered && !mini && !ad && !isLive && !held && !premiering && (
        <EndScreen
          key={`end-${video.id}`}
          videoId={video.id}
          data={video.endscreen}
          time={time}
          size={size}
          show={show}
          hidden={ended}
          channelName={video.channel.name}
        />
      )}

      {video.quizzes && !covered && !mini && !ad && !held && !premiering && !ended && <Quizzes key={`quiz-${video.id}`} quizzes={video.quizzes} time={time} size={size} />}

      {upNext && !mini && video.next && (
        <UpNext next={video.next} onCancel={() => setCancelled(true)} onPlay={() => router.push(`/watch?v=${video.next!.id}`)} />
      )}

      {promo === "shown" && !covered && !mini && !ad && (
        <PaidPromotion
          className="absolute z-10"
          style={{ top: embed ? 60 : fullscreen ? 48 : 8, left: fullscreen ? 24 : 12 }}
          onDone={() => setPromo("done")}
        />
      )}

      {embed && show && (
        <EmbedTitle
          id={video.id}
          title={video.title}
          channel={embed.channel}
          onShare={() => {
            media.current?.pause();
            openShare(video.id, Math.floor(media.current?.currentTime ?? 0));
          }}
        />
      )}

      {fullscreen && show && !embed && !ad && !covered && (
        <div translate="no" className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/50 to-transparent px-6 pt-4 pb-10 text-lg leading-[23px]">
          {video.title}
        </div>
      )}

      {!mini && embed?.controls !== false && (
        <div
          className={`absolute inset-x-3 bottom-0 z-20 ${covered ? `pointer-events-none ${grid.scrolling ? "" : "hidden"}` : `transition-opacity duration-200 ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}`}
          style={grid.scrolling ? (grid.open ? { bottom: "calc(70% - var(--grid) * 100%)", opacity: "var(--grid)" } : { bottom: "calc(var(--grid) * 100%)", opacity: "calc(1 - var(--grid) * 3)" }) : undefined}
          onPointerEnter={() => setOverControls(true)}
          onPointerLeave={() => {
            setOverControls(false);
            setTip(null);
          }}
          onPointerOver={tipFor}
        >
          {jumpTo != null && overControls && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 pb-2">
              <button
                className="flex h-9 items-center gap-1 rounded-full bg-black/60 pr-4 pl-3 text-sm font-medium whitespace-nowrap hover:bg-black/80"
                onClick={() => {
                  seek(jumpTo);
                  flash(undefined, "Jump ahead");
                }}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m5 6 6 6-6 6M13 6l6 6-6 6" />
                </svg>
                Jump ahead
              </button>
            </div>
          )}
          {ad && (
            <div className="py-px">
              <AdBar at={adTime / ad.duration} className="h-1 overflow-hidden rounded-[3px] bg-[rgba(40,40,40,0.6)]" />
            </div>
          )}
          {!ad && (
            <ProgressBar
              ref={bar}
              time={time}
              duration={total}
              chapters={isLive || premiering ? [] : video.chapters}
              live={isLive}
              disabled={isLive && !rewind}
              storyboard={video.storyboard}
              range={range}
              heat={premiering || video.live ? null : video.heat}
              marks={ads.next ? [ads.next.at, ...ads.breaks] : ads.breaks}
              frameWidth={frameWidth}
              onScrub={(t) => {
                const el = media.current!;
                if (t === null) {
                  if (resumeAfterScrub.current) play();
                  setScrubbing(false);
                  return;
                }
                if (!scrubbing) {
                  resumeAfterScrub.current = !el.paused;
                  setScrubbing(true);
                  el.pause();
                }
                seek(t);
              }}
              onSeek={seek}
            />
          )}
          <div className="flex h-14 items-center justify-between py-2 text-sm font-medium">
            <div className="flex min-w-0 items-center">
              <button
                aria-label={on ? "Pause (k)" : ended ? "Replay" : "Play (k)"}
                data-tip={on ? "Pause (k)" : ended ? "Replay" : "Play (k)"}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-black/30"
                onClick={() => (ended ? seek(0) : toggle())}
              >
                {on ? <I.PauseIcon className="size-6" /> : <I.PlayIcon className="size-6" />}
              </button>
              {goPrev && (
                <button
                  aria-label="Previous (SHIFT+p)"
                  data-tip="Previous (SHIFT+p)"
                  className="ml-2 grid size-10 shrink-0 place-items-center rounded-full bg-black/30"
                  onClick={goPrev}
                >
                  <I.PrevIcon className="size-6" />
                </button>
              )}
              {goNext && (
                <button
                  aria-label="Next (SHIFT+n)"
                  data-tip="Next (SHIFT+n)"
                  className="ml-2 grid size-10 shrink-0 place-items-center rounded-full bg-black/30"
                  onClick={goNext}
                >
                  <I.NextIcon className="size-6" />
                </button>
              )}
              <div
                className="ml-3 flex h-10 shrink-0 items-center rounded-[28px] bg-black/30"
                onPointerEnter={() => setVolumeOpen(true)}
                onPointerLeave={() => setVolumeOpen(false)}
              >
                <button
                  aria-label={muted ? "Unmute (m)" : "Mute (m)"}
                  data-tip={muted ? "Unmute (m)" : "Mute (m)"}
                  className="grid size-10 place-items-center"
                  onClick={toggleMute}
                >
                  {muted || volume === 0 ? (
                    <I.VolumeMutedIcon className="size-6" />
                  ) : volume < 0.5 ? (
                    <I.VolumeLowIcon className="size-6" />
                  ) : (
                    <I.VolumeHighIcon className="size-6" />
                  )}
                </button>
                <div className={`overflow-hidden transition-[width] duration-200 ${volumeOpen ? "w-[71px]" : "w-0"}`}>
                  <Slider label="Volume" className="w-[52px]" value={muted ? 0 : volume} onChange={changeVolume} />
                </div>
              </div>
              {compact && controlsOpen ? null : isLive || premiering ? (
                <button
                  disabled={atEdge}
                  data-tip={atEdge ? "" : "Skip ahead to live broadcast."}
                  className="ml-2 flex h-10 shrink-0 items-center gap-1.5 rounded-[28px] bg-black/30 px-4 disabled:cursor-default"
                  onClick={() => {
                    if (isLive) toLive();
                    else seek(edge);
                    play();
                  }}
                >
                  <span className={`size-1.5 rounded-full ${atEdge ? "bg-[#ff0033]" : "bg-[#757575]"}`} />
                  {premiering ? "Premiere" : "Live"}
                </button>
              ) : ad ? (
                <div className="ml-2 flex h-10 shrink-0 items-center rounded-[28px] bg-black/30 px-4 tabular-nums">
                  {formatDuration(adTime)}
                  <span className="px-1">/</span>
                  {formatDuration(ad.duration)}
                </div>
              ) : (
                <button
                  className="ml-2 flex h-10 shrink-0 items-center rounded-[28px] bg-black/30 px-4 tabular-nums"
                  onClick={() => setRemaining((r) => !r)}
                >
                  {remaining ? `-${formatDuration(duration - time)}` : formatDuration(time)}
                  <span className="px-1">/</span>
                  {formatDuration(duration)}
                </button>
              )}
              {chapter >= 0 && !compact && !ad && (
                <button
                  className="ml-2 flex h-10 min-w-0 items-center rounded-[28px] bg-black/30 pr-3 pl-4 text-[13px]"
                  onClick={() => window.dispatchEvent(new CustomEvent("yt:chapters"))}
                >
                  <span translate="no" className="truncate">{video.chapters[chapter].title}</span>
                  <I.ChevronRightIcon className="size-5 shrink-0" />
                </button>
              )}
            </div>
            <div className={`ml-3 flex h-10 shrink-0 items-center rounded-[28px] bg-black/30 px-1 ${compact && controlsOpen ? "gap-1" : ""}`}>
              {compact && !controlsOpen ? (
                <button aria-label="Expand" className="grid h-10 w-8 place-items-center" onClick={() => setControlsOpen(true)}>
                  <I.ControlsChevronIcon className="size-8" />
                </button>
              ) : (
                <>
                  {compact && (
                    <button aria-label="Close" className="grid h-10 w-8 place-items-center" onClick={() => setControlsOpen(false)}>
                      <I.ControlsChevronIcon className="size-8 rotate-180" />
                    </button>
                  )}
                  {!isLive && !premiering && !embed && !compact && !ad && (
                    <button
                      aria-label={autoplay ? "Autoplay is on" : "Autoplay is off"}
                      data-tip={autoplay ? "Autoplay is on" : "Autoplay is off"}
                      className="grid h-10 w-12 place-items-center"
                      onClick={() => {
                        keep("player-autoplay", !autoplay);
                        setAutoplay(!autoplay);
                      }}
                    >
                      <span className={`relative h-[18px] w-[30px] rounded-[9px] transition-colors ${autoplay ? "bg-white" : "bg-white/30"}`}>
                        <span
                          className={`absolute top-0 grid size-[18px] place-items-center rounded-full transition-transform ${autoplay ? "translate-x-3 bg-[#0f0f0f]" : "bg-[#717171]"}`}
                        >
                          {autoplay ? <I.PlayIcon className="size-2.5" /> : <I.PauseIcon className="size-2.5" />}
                        </span>
                      </span>
                    </button>
                  )}
                  <button
                    aria-label={tracks.length ? "Subtitles/closed captions (c)" : "Subtitles/closed captions unavailable"}
                    aria-pressed={Boolean(caption && !ad)}
                    data-tip={tracks.length ? "Subtitles/closed captions (c)" : "Subtitles/closed captions unavailable"}
                    className={`relative grid h-10 ${ctl} place-items-center ${tracks.length ? "" : "opacity-50"}`}
                    onClick={() => !ad && toggleCaptions()}
                  >
                    <I.CaptionsIcon className="size-6" />
                    {caption && !ad && <span className="absolute bottom-[7px] left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-[#ff0033]" />}
                  </button>
                  {!(compact && size.w < 400) && (
                    <button
                      aria-label="Settings"
                      data-tip={panel ? "" : "Settings"}
                      className={`grid h-10 ${ctl} place-items-center`}
                      onClick={() => setPanel(panel ? null : "main")}
                    >
                      <I.SettingsIcon className={`size-6 transition-transform duration-100 ${panel ? "rotate-[30deg]" : ""}`} />
                    </button>
                  )}
                  {embed && (
                    <a
                      href={`/watch?v=${video.id}${time >= 1 ? `&t=${Math.floor(time)}` : ""}`}
                      target="_blank"
                      rel="noopener"
                      aria-label="Watch on YouTube"
                      data-tip="Watch on YouTube"
                      className="grid h-10 w-[79px] place-items-center"
                      onClick={() => media.current?.pause()}
                    >
                      <Logo className="h-[18px] w-[67px] text-white [&>path:first-of-type]:fill-white [&>path:nth-of-type(2)]:fill-[#0f0f0f]" />
                    </a>
                  )}
                  {!fullscreen && !embed && (
                    <button
                      aria-label={theater ? "Default view (t)" : "Theater mode (t)"}
                      data-tip={theater ? "Default view (t)" : "Theater mode (t)"}
                      className={`grid h-10 ${ctl} place-items-center`}
                      onClick={() => setTheater(!theater)}
                    >
                      {theater ? <I.TheaterExitIcon className="size-6" /> : <I.TheaterIcon className="size-6" />}
                    </button>
                  )}
                  {embed?.fullscreen !== false && (
                    <button
                      aria-label={fullscreen ? "Exit full screen (f)" : "Full screen (f)"}
                      data-tip={fullscreen ? "Exit full screen (f)" : "Full screen (f)"}
                      className={`grid h-10 ${ctl} place-items-center`}
                      onClick={toggleFullscreen}
                    >
                      {fullscreen ? <I.FullscreenExitIcon className="size-6" /> : <I.FullscreenIcon className="size-6" />}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <MoreVideos grid={grid} show={show} />

      {wall && <EndWall {...wall} />}

      {video.quick && <QuickActions videoId={video.id} kids={video.kids} info={video.quick} enabled={fullscreen && !mini && !ad && !held && !ended && !covered} show={show} />}

      {tip?.text && show && !panel && !covered && (
        <div
          className="pointer-events-none absolute bottom-[74px] -translate-x-1/2 rounded-[4px] bg-[rgba(28,28,28,0.9)] px-[9px] py-[5px] text-[13px] leading-[15px] font-medium whitespace-nowrap"
          style={{ left: Math.min(Math.max(tip.x, 60), size.w - 60) }}
        >
          {tip.text}
        </div>
      )}

      {burst && !mini && <ThanksBurst key={burst.key} amount={burst.amount} onDone={() => setBurst(null)} />}

      {nerds && <StatsForNerds media={media} hls={hls} videoId={video.id} stable={stable} live={isLive ? { dvr: rewind, latency: video.latency ?? "normal" } : null} onClose={() => setNerds(false)} />}

      {menuAt && !mini && <ContextMenu x={menuAt.x} y={menuAt.y} width={size.w} height={size.h} items={contextItems} onPick={pick} onClose={closeMenu} />}

      {panel && !mini && !covered && (
        <SettingsMenu
          panel={panel}
          setPanel={setPanel}
          width={size.w}
          maxHeight={Math.max(120, size.h - 74)}
          levels={ad ? [] : levels}
          level={level}
          auto={levels.find((l) => l.index === autoLevel)}
          setLevel={(index) => {
            setEnhanced(false);
            setLevel(index);
            if (hls.current) hls.current.currentLevel = index;
          }}
          premium={!isLive && !premiering ? (video.premium ?? null) : null}
          enhanced={enhanced}
          setEnhanced={() => {
            if (video.premium !== "on") {
              offerPremium(`Get ${BRAND} Premium to watch in 1080p Premium`);
              return;
            }
            const top = levels.find((l) => l.height === 1080);
            if (!top) return;
            setEnhanced(true);
            setLevel(top.index);
            if (hls.current) hls.current.currentLevel = top.index;
          }}
          rate={rate}
          setRate={changeRate}
          faster={video.fast ? "on" : embed ? null : "upsell"}
          onFaster={() => offerPremium(`Get ${BRAND} Premium to watch at up to 4x speed`)}
          live={(isLive && !rewind) || premiering || Boolean(ad)}
          languages={ad ? [] : languages}
          language={language}
          setLanguage={(lang) => chooseAudio(hls.current, lang)}
          captions={tracks}
          caption={caption}
          captionTo={captionTo}
          setCaption={chooseCaption}
          captionStyle={captionStyle}
          setCaptionStyle={(patch) => styleCaptions(patch, 3000)}
          sleep={sleep}
          setSleep={setSleep}
          left={duration - time}
          stable={stable}
          setStable={(on) => {
            keep("player-stable-volume", on);
            setStable(on);
          }}
          boost={boost}
          setBoost={(on) => {
            keep("player-voice-boost", on);
            setBoost(on);
          }}
          ambient={!embed && document.documentElement.classList.contains("dark") ? ambient : null}
          setAmbient={setAmbient}
        />
      )}

      {mini && (
        <>
          <div className="absolute inset-0 bg-black/60 opacity-0 transition-opacity duration-200 group-hover/player:opacity-100">
            <button aria-label="Expand (i)" className="absolute top-0 left-0 grid size-10 place-items-center" onClick={expand}>
              <I.ExpandIcon className="size-6" />
            </button>
            <button aria-label="Close" className="absolute top-0 right-0 grid size-10 place-items-center" onClick={askToClose}>
              <I.CloseIcon className="size-6" />
            </button>
            <button
              aria-label={on ? "Pause (k)" : "Play (k)"}
              className="absolute top-1/2 left-1/2 grid size-[42px] -translate-1/2 place-items-center"
              onClick={() => (ended && !asleep ? seek(0) : toggle())}
            >
              {on ? <I.PauseIcon className="size-[42px]" /> : <I.PlayIcon className="size-[42px]" />}
            </button>
            {queued > 0 && !ad && (
              <button
                aria-label="Previous (SHIFT+p)"
                className="absolute top-1/2 left-[calc(50%-72px)] grid size-9 -translate-1/2 place-items-center"
                onClick={() => stepQueue(-1, router.push)}
              >
                <I.PrevIcon className="size-7" />
              </button>
            )}
            {queue.length > queued + 1 && !ad && (
              <button
                aria-label="Next (SHIFT+n)"
                className="absolute top-1/2 left-[calc(50%+72px)] grid size-9 -translate-1/2 place-items-center"
                onClick={() => stepQueue(1, router.push)}
              >
                <I.NextIcon className="size-7" />
              </button>
            )}
            <div className="absolute bottom-3 left-3 flex items-center gap-1 text-xs leading-[14px] font-medium tabular-nums">
              {held || ad ? null : isLive || premiering ? (
                <>
                  <span className={`size-1.5 rounded-full ${atEdge ? "bg-[#ff0033]" : "bg-[#757575]"}`} />
                  {premiering ? "Premiere" : "LIVE"}
                </>
              ) : (
                `${formatDuration(time)} / ${formatDuration(duration)}`
              )}
            </div>
          </div>
          <div ref={miniBar} hidden={(isLive && !rewind) || premiering || held || Boolean(ad)} className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20" style={{ "--d": total || 1 } as React.CSSProperties}>
            <div className="h-full bg-[#ff0033]" style={{ width: "calc(clamp(0, var(--t) / var(--d), 1) * 100%)" }} />
          </div>
        </>
      )}
      {timesUp > 0 &&
        createPortal(
          <div className="text-text">
            <Confirm title="Time's up" action="Add time" cancel="Dismiss" onConfirm={addTime} onClose={dismissTimer}>
              <p>We hope you&apos;re fast asleep, but you can always add more time</p>
            </Confirm>
          </div>,
          document.body,
        )}
    </div>
  );
}
