import { embedList, embedVideo } from "@/lib/actions/embed";
import type { EmbedChannel } from "./EmbedTitle";
import type { Screen } from "./Interstitial";
import { currentMedia, stored, type PlayerVideo } from "./store";

export type EmbedResult = { id: string; video: PlayerVideo; channel: EmbedChannel } | { id: string; error: number; screen: Screen; by?: string };
export type EmbedSetup = { ids: string[]; index: number; listId: string | null; autoplay: boolean; muted: boolean; loop: boolean; end: number | null };
export type EmbedControl = ReturnType<typeof createEmbed>;

type State = { shown: EmbedResult | null; started: boolean; take: number; ids: string[]; index: number; loop: boolean; end: number | null };
type Opening = { start: number; end: number | null; play: boolean };
type VideoArg = { videoId?: unknown; mediaContentUrl?: unknown; startSeconds?: unknown; endSeconds?: unknown };
type ListArg = { list?: unknown; listType?: unknown; index?: unknown; startSeconds?: unknown };

const UNSTARTED = -1;
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
const CUED = 5;

const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const QUALITY: [number, string][] = [[2880, "highres"], [2160, "hd2160"], [1440, "hd1440"], [1080, "hd1080"], [720, "hd720"], [480, "large"], [360, "medium"], [240, "small"], [1, "tiny"]];
const VIDEO_IDS = /^[\w-]{11}(,[\w-]{11})*$/;
const VIDEO_URL = /(?:\/v\/|\/embed\/|\/shorts\/|youtu\.be\/|[?&]v=)([\w-]{11})/;

const seconds = (value: unknown) => Math.max(0, Number(value) || 0);
const isObject = (value: unknown) => typeof value === "object" && value !== null && !Array.isArray(value);

function shuffled(ids: string[]) {
  const list = [...ids];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createEmbed(page: EmbedResult | null, setup: EmbedSetup) {
  const first = page && "video" in page ? page.video : null;
  const listeners = new Set<() => void>();
  const watchers = new Set<(event: string, data: unknown) => void>();
  let state: State = {
    shown: page,
    started: Boolean(first && (setup.autoplay || first.live || first.premiere)),
    take: 0,
    ids: setup.ids,
    index: setup.index,
    loop: setup.loop,
    end: setup.end,
  };
  let status = first && !state.started ? CUED : UNSTARTED;
  let opening: Opening | null = null;
  let order = setup.ids;
  let listId = setup.listId;
  let rate = 1;
  let sound: { volume: number; muted: boolean } | null = null;

  const set = (patch: Partial<State>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };
  const emit = (event: string, data: unknown = null) => {
    for (const watcher of watchers) watcher(event, data);
  };
  const report = (next: number) => {
    if (next === status) return;
    status = next;
    emit("onStateChange", next);
  };
  const media = () => (state.started && !opening ? currentMedia() : null);
  const video = () => (state.shown && "video" in state.shown ? state.shown.video : null);
  const level = () => sound ?? { volume: stored("player-volume", 1), muted: setup.muted || stored("player-muted", false) };

  const onBlocked = (error: unknown) => {
    if (error instanceof DOMException && error.name === "NotAllowedError") emit("onAutoplayBlocked");
  };
  const play = (at?: number) => {
    const el = media();
    if (!el) return;
    if (at !== undefined) el.currentTime = at;
    el.play().catch(onBlocked);
  };
  const start = (at?: number) => {
    const { shown } = state;
    if (!shown || !("video" in shown)) return;
    set({ shown: at === undefined ? shown : { ...shown, video: { ...shown.video, start: at } }, started: true });
    report(UNSTARTED);
  };

  async function show(id: string, next: Opening) {
    media()?.pause();
    opening = next;
    rate = 1;
    report(UNSTARTED);
    const shown = await embedVideo(id).catch((): EmbedResult => ({ id, error: 5, screen: "embedGone" }));
    if (opening !== next) return;
    opening = null;
    const ok = "video" in shown;
    set({
      shown: ok ? { ...shown, video: { ...shown.video, start: next.start } } : shown,
      started: ok && (next.play || Boolean(shown.video.premiere)),
      take: state.take + 1,
      end: next.end,
    });
    if (!ok) emit("onError", shown.error);
    else if (!state.started) report(CUED);
  }

  const openVideo = (id: unknown, options: VideoArg, play: boolean) => {
    order = [];
    listId = null;
    set({ ids: [], index: 0 });
    void show(String(id), { start: seconds(options.startSeconds), end: options.endSeconds == null ? null : seconds(options.endSeconds), play });
  };
  const byId = (play: boolean) => (arg: unknown, startSeconds?: unknown) => {
    const options = isObject(arg) ? (arg as VideoArg) : { videoId: arg, startSeconds };
    openVideo(options.videoId, options, play);
  };
  const byUrl = (play: boolean) => (arg: unknown, startSeconds?: unknown) => {
    const options = isObject(arg) ? (arg as VideoArg) : { mediaContentUrl: arg, startSeconds };
    openVideo(String(options.mediaContentUrl).match(VIDEO_URL)?.[1], options, play);
  };
  const byList = (play: boolean) => async (arg: unknown, index?: unknown, startSeconds?: unknown) => {
    const { list, listType, ...options } = isObject(arg) ? (arg as ListArg) : ({ list: arg, index, startSeconds } as ListArg);
    const next = { start: seconds(options.startSeconds), end: null, play };
    media()?.pause();
    opening = next;
    const given = Array.isArray(list) ? list.map(String) : VIDEO_IDS.test(String(list)) ? String(list).split(",") : null;
    const ids = given ?? (await embedList(String(list), String(listType ?? "playlist")).catch(() => []));
    if (opening !== next) return;
    order = ids;
    listId = given ? null : String(list);
    set({ ids, index: Math.min(Math.floor(seconds(options.index)), Math.max(0, ids.length - 1)) });
    void show(ids[state.index] ?? "", next);
  };

  const go = (index: number) => {
    if (state.ids[index] === undefined) return;
    set({ index });
    void show(state.ids[index], { start: 0, end: null, play: true });
  };
  const onSeek = () => {
    if (state.end !== null) set({ end: null });
  };
  const onEnded = () => {
    report(ENDED);
    onSeek();
    const { ids, index, loop } = state;
    if (index + 1 < ids.length) go(index + 1);
    else if (loop && ids.length > 1) go(0);
    else if (loop) play(0);
    else return false;
    return true;
  };

  const adjust = (patch: Partial<{ volume: number; muted: boolean }>) => {
    const el = media();
    if (el) Object.assign(el, patch);
    else {
      sound = { ...level(), ...patch };
      emit("onVolumeChange", { volume: Math.round(sound.volume * 100), muted: sound.muted });
    }
  };

  const commands: Record<string, (...args: unknown[]) => unknown> = {
    playVideo() {
      if (opening) opening.play = true;
      else if (!state.started) start();
      else play(status === ENDED ? 0 : undefined);
    },
    pauseVideo() {
      if (opening) opening.play = false;
      else media()?.pause();
    },
    stopVideo() {
      if (opening) opening.play = false;
      if (opening || !state.started) return;
      set({ started: false, take: state.take + 1 });
      report(CUED);
    },
    seekTo(to) {
      const at = seconds(to);
      if (opening) return Object.assign(opening, { start: at, end: null, play: true });
      onSeek();
      const el = media();
      if (!el) start(at);
      else if (status === PAUSED) el.currentTime = at;
      else play(at);
    },
    loadVideoById: byId(true),
    cueVideoById: byId(false),
    loadVideoByUrl: byUrl(true),
    cueVideoByUrl: byUrl(false),
    loadPlaylist: byList(true),
    cuePlaylist: byList(false),
    nextVideo() {
      const { ids, index, loop } = state;
      if (index + 1 < ids.length || loop) return go((index + 1) % ids.length);
      if (!ids.length) return;
      media()?.pause();
      report(ENDED);
    },
    previousVideo() {
      const { ids, index, loop } = state;
      if (ids.length) go(index ? index - 1 : loop ? ids.length - 1 : 0);
    },
    playVideoAt: (index) => go(Math.floor(seconds(index))),
    setLoop: (on) => set({ loop: Boolean(on) }),
    setShuffle(on) {
      const current = state.ids[state.index];
      if (current === undefined) return;
      const ids = on ? [current, ...shuffled(state.ids.filter((_, i) => i !== state.index))] : order;
      set({ ids, index: ids.indexOf(current) });
    },
    mute: () => adjust({ muted: true }),
    unMute: () => adjust({ muted: false }),
    setVolume: (volume) => adjust({ volume: Math.min(100, seconds(volume)) / 100 }),
    setPlaybackRate(value) {
      const want = Number(value) || 1;
      const next = want >= 1 ? RATES.findLast((r) => r <= want)! : RATES.find((r) => r >= want)!;
      const el = media();
      if (el) el.playbackRate = next;
      else if (next !== rate) emit("onPlaybackRateChange", (rate = next));
    },
    setPlaybackQuality() {},
    setSphericalProperties() {},
  };

  return {
    commands,
    level,
    onSeek,
    onEnded,
    onBlocked,
    get: () => state,
    status: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    watch(watcher: (event: string, data: unknown) => void) {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    refresh(next: EmbedResult | null) {
      const now = video();
      if (opening || !next || !("video" in next) || next === state.shown || now?.id !== next.id) return;
      set({ shown: { ...next, video: { ...next.video, start: now.start, hls: now.hls.includes("/live/") ? now.hls : next.video.hls } } });
    },
    attach(el: HTMLVideoElement) {
      el.defaultPlaybackRate = el.playbackRate = rate;
      const on: Record<string, () => void> = {
        playing: () => report(PLAYING),
        waiting: () => !el.paused && report(BUFFERING),
        pause: () => !opening && !el.ended && status !== ENDED && report(PAUSED),
        resize: () => emit("onPlaybackQualityChange", quality(el)),
        ratechange: () => el.playbackRate !== rate && emit("onPlaybackRateChange", (rate = el.playbackRate)),
        volumechange() {
          sound = { volume: el.volume, muted: el.muted };
          emit("onVolumeChange", { volume: Math.round(el.volume * 100), muted: el.muted });
        },
      };
      for (const event in on) el.addEventListener(event, on[event]);
      return () => {
        for (const event in on) el.removeEventListener(event, on[event]);
      };
    },
    info() {
      const el = media();
      const now = video();
      const { shown, ids, index } = state;
      const { volume, muted } = level();
      const length = el?.duration === Infinity && el.seekable.length ? el.seekable.end(0) : el?.duration || now?.duration || 0;
      const loaded = el?.buffered.length && length ? Math.min(1, el.buffered.end(el.buffered.length - 1) / length) : 0;
      return {
        playerState: status,
        currentTime: el?.currentTime ?? now?.start ?? 0,
        duration: length,
        videoLoadedFraction: loaded,
        videoBytesLoaded: Math.round(loaded * 1000),
        videoBytesTotal: 1000,
        videoStartBytes: 0,
        volume: Math.round(volume * 100),
        muted,
        playbackRate: rate,
        availablePlaybackRates: RATES,
        playbackQuality: el ? quality(el) : "unknown",
        sphericalProperties: {},
        videoUrl: shown ? `${location.origin}/watch?v=${shown.id}` : location.origin,
        videoData: {
          video_id: shown?.id ?? "",
          title: now?.title ?? "",
          author: now?.channel.name ?? "",
          list: listId ?? "",
          isLive: Boolean(now?.live),
          isPlayable: Boolean(now),
          errorCode: shown && "error" in shown ? shown.error : null,
        },
        playlist: ids.length ? ids : null,
        playlistIndex: ids.length ? index : -1,
        playlistId: listId,
      };
    },
  };
}

function quality(el: HTMLVideoElement) {
  const height = Math.round(Math.max(el.videoHeight, (el.videoWidth * 9) / 16));
  return QUALITY.find(([min]) => height >= min)?.[1] ?? "unknown";
}
