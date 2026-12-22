import { onAdCenterClosed, openAdCenter } from "@/components/ads/AdCenter";
import type { Ad } from "@/lib/adTypes";
import { currentMedia, setHeld } from "./store";

type State = { videoId: string | null; held: boolean; pod: Ad[]; index: number; last: Ad | null; next: { at: number; ads: Ad[] } | null; breaks: number[] };

const IDLE: State = { videoId: null, held: false, pod: [], index: 0, last: null, next: null, breaks: [] };
const NOTICE = 5;

const listeners = new Set<() => void>();
let state = IDLE;
let session = 0;
let asking = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  setHeld(state.held);
  for (const listener of listeners) listener();
}

export const adStore = {
  get: () => state,
  server: () => IDLE,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

const request = (id: string, slot: "pre" | "mid"): Promise<Ad[]> =>
  fetch(`/api/ads/break?v=${id}&slot=${slot}`, { signal: AbortSignal.timeout(4000) })
    .then((r) => r.json())
    .then((d: { ads: Ad[] }) => d.ads)
    .catch(() => []);

function resume() {
  set({ held: false, pod: [], index: 0 });
  void currentMedia()
    ?.play()
    .catch(() => {});
}

export function openAds(id: string, breaks: number[], pre: boolean) {
  const mine = ++session;
  asking = false;
  set({ ...IDLE, videoId: id, breaks, held: pre });
  if (pre) void request(id, "pre").then((ads) => mine === session && (ads.length ? set({ pod: ads }) : resume()));
}

export function closeAds() {
  session++;
  set(IDLE);
}

export function watchBreaks(time: number) {
  if (state.held || asking) return;
  if (state.next) {
    if (time < state.next.at) return;
    currentMedia()?.pause();
    set({ held: true, pod: state.next.ads, index: 0, next: null, breaks: state.breaks.filter((at) => at > time) });
    return;
  }
  const at = state.breaks.findLast((b) => b <= time + NOTICE);
  if (at === undefined) return;
  const mine = session;
  asking = true;
  void request(state.videoId!, "mid").then((ads) => {
    if (mine !== session) return;
    asking = false;
    set({ breaks: state.breaks.filter((b) => b > at), next: ads.length ? { at, ads } : null });
  });
}

export const adStarted = (ad: Ad) => set({ last: ad });

export function showAdInfo(ad: Ad, el: HTMLVideoElement | null) {
  if (el && !el.paused) {
    el.pause();
    const off = onAdCenterClosed(() => {
      off();
      if (el.isConnected) void el.play().catch(() => {});
    });
  }
  openAdCenter(ad);
}

export function endAd(all = false) {
  if (!all && state.index + 1 < state.pod.length) set({ index: state.index + 1 });
  else resume();
}
