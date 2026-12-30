import type { LiveStatus } from "@/components/live/useLiveViewer";
import type { EndScreenData } from "./EndScreen";
import type { WatermarkData } from "./Watermark";
import type { Chapter } from "@/lib/chapters";
import type { ShownQuiz } from "@/lib/quizTypes";
import type { Reaction } from "@/lib/reactions";
import type { Latency } from "@/lib/streamTypes";

export type Storyboard = { url: string; cols: number; rows: number; width: number; height: number; interval: number; count: number };
export type Caption = { lang: string; label: string; url: string; auto: boolean };

export type NextVideo = { id: string; title: string; channel: string; thumbnail: string; duration: number };

export type QuickInfo = { reaction: Reaction; likes: number; showLikes: boolean; comments: boolean; chat: boolean; signedIn: boolean };

export type PlayerVideo = {
  id: string;
  title: string;
  hls: string;
  duration: number;
  poster: string;
  channel: { name: string; handle: string };
  storyboard: Storyboard | null;
  captions: Caption[];
  chapters: Chapter[];
  heat?: { values: number[]; peak: number | null } | null;
  start: number;
  captionsAlways?: boolean;
  audioLang?: string | null;
  next?: NextVideo | null;
  live?: boolean;
  dvr?: boolean;
  latency?: Latency;
  watching?: number;
  products?: number;
  premiere?: { at: number | null; reminder: boolean | null; stream?: boolean };
  endscreen?: EndScreenData;
  watermark?: WatermarkData;
  offline?: string;
  premium?: "on" | "upsell";
  fast?: boolean;
  jump?: boolean;
  paidPromotion?: boolean;
  kids?: boolean;
  embeddable?: boolean;
  adBreaks?: number[];
  quick?: QuickInfo;
  quizzes?: ShownQuiz[];
};

export type Range = { start: number; end: number };

export type QueueItem = { id: string; title: string; channel: string; thumbnail: string; duration: number; live: boolean };

export type State = { video: PlayerVideo | null; slot: HTMLElement | null; mini: boolean; theater: boolean; ambient: boolean; range: Range | null; repeat: Range | null; queue: QueueItem[]; comments: boolean; chatHidden: boolean; closing: boolean };

export function stored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

export const keep = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const EMPTY: State = { video: null, slot: null, mini: false, theater: false, ambient: true, range: null, repeat: null, queue: [], comments: false, chatHidden: false, closing: false };

const listeners = new Set<() => void>();
let state: State = {
  ...EMPTY,
  theater: typeof document !== "undefined" && /(?:^|; )wide=1(?:;|$)/.test(document.cookie),
  ambient: typeof localStorage === "undefined" || localStorage.getItem("player-ambient") !== "false",
};
let media: HTMLVideoElement | null = null;
let held = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export const playerStore = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export function attach(slot: HTMLElement, video: PlayerVideo) {
  const now = state.video;
  const same = now?.id === video.id && (Boolean(now.live) || !video.live);
  set({ slot, mini: false, comments: same && state.comments, chatHidden: same && state.chatHidden, repeat: same ? state.repeat : null, video: same ? { ...video, start: now.start, hls: now.hls, offline: now.offline, duration: now.duration, adBreaks: now.adBreaks ?? video.adBreaks } : video });
}

export function detach(slot: HTMLElement) {
  if (state.slot !== slot) return;
  set({ slot: null });
  queueMicrotask(() => {
    if (state.slot || state.mini) return;
    if (state.queue.length && state.video) set({ mini: true });
    else set({ video: null });
  });
}

export const openMini = () => set({ mini: Boolean(state.video) });
export const setClosing = (closing: boolean) => set({ closing });
export const askToClose = () => (state.queue.length ? set({ closing: true }) : closeMini());
export const closeMini = () => set({ mini: false, closing: false, video: state.slot ? state.video : null, queue: state.slot ? state.queue : [] });

export const playInMini = (video: PlayerVideo) => set({ video, mini: true });

export const setComments = (comments: boolean) => set({ comments });

export const setChatHidden = (chatHidden: boolean) => set({ chatHidden });

export const setQueue = (queue: QueueItem[]) => set({ queue });

export function setTheater(on: boolean) {
  document.cookie = `wide=${on ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.classList.toggle("theater", on);
  set({ theater: on });
}

export const setRepeat = (repeat: Range | null) => set({ repeat });

export const setRange = (range: Range | null) => set({ range });

export function setAmbient(on: boolean) {
  localStorage.setItem("player-ambient", String(on));
  set({ ambient: on });
}

export const setMedia = (el: HTMLVideoElement | null) => void (media = el);

export const setHeld = (on: boolean) => void (held = on);

export const mediaTime = () => media?.currentTime ?? 0;

export const currentMedia = () => media;

export function seekTo(time: number) {
  if (!media) return;
  media.currentTime = time;
  if (!held) void media.play().catch(() => {});
}

export type LiveState = { id: string; status: LiveStatus; viewers: number };

const liveListeners = new Set<() => void>();
let live: LiveState | null = null;

export const liveStore = {
  get: () => live,
  subscribe(listener: () => void) {
    liveListeners.add(listener);
    return () => void liveListeners.delete(listener);
  },
};

export function setLive(next: LiveState | null) {
  live = next;
  for (const listener of liveListeners) listener();
}
