"use client";

import { type RefObject, useEffect } from "react";
import { markFinished } from "./finished";

type Nav = { entries(): { url: string | null }[]; currentEntry: { index: number } | null };

const landing = typeof location === "undefined" ? "" : location.href;

function previous() {
  if (location.href === landing) return document.referrer || null;
  const nav = (window as Window & { navigation?: Nav }).navigation;
  return nav?.currentEntry ? nav.entries()[nav.currentEntry.index - 1]?.url : null;
}

let promoted: string | null = null;
export const openedFromAd = (videoId: string) => void (promoted = videoId);
export const fromAd = (videoId: string) => promoted === videoId;

function source() {
  if (new URLSearchParams(location.search).has("list")) return "playlist";
  const prev = previous();
  const url = prev ? new URL(prev) : null;
  if (!url || url.origin !== location.origin) return "direct";
  const path = url.pathname;
  if (path === "/watch") return "suggested";
  if (path === "/results") return "search";
  if (path === "/playlist") return "playlist";
  if (path.startsWith("/shorts")) return "shorts";
  if (path.startsWith("/@") || path.startsWith("/channel/")) return "channel";
  return "browse";
}

const list = () => (location.pathname === "/watch" || location.pathname.startsWith("/embed/") ? new URLSearchParams(location.search).get("list") : null);

const post = (body: object, beacon = false) => {
  const data = JSON.stringify(body);
  if (beacon) navigator.sendBeacon("/api/watch", new Blob([data], { type: "application/json" }));
  else return fetch("/api/watch", { method: "POST", headers: { "content-type": "application/json" }, body: data, keepalive: true });
};

export function useViewTracking(media: RefObject<HTMLVideoElement | null>, videoId: string, duration: number, from?: string, anon?: string) {
  useEffect(() => {
    const el = media.current;
    if (!el || !videoId) return;
    const origin = fromAd(videoId) ? "ad" : (from ?? source());
    const playlist = list();
    let view: string | null = null;
    let starting = false;
    let watched = 0;
    let since = 0;
    let last = el.currentTime;
    const sent = new Set<number>();
    const fresh = new Set<number>();

    const tally = () => {
      if (!since) return;
      const now = performance.now();
      watched += (now - since) / 1000;
      since = now;
    };

    const beat = (beacon = false) => {
      tally();
      if (!view || (watched < 0.5 && !fresh.size)) return;
      const buckets = [...fresh];
      for (const b of buckets) sent.add(b);
      fresh.clear();
      post({ type: "beat", view, v: videoId, t: el.currentTime, watched, buckets, anon }, beacon)
        ?.then((r) => (r.ok ? r.json() : null))
        .then((d: { finished: boolean } | null) => d?.finished && markFinished(videoId))
        .catch(() => {});
      watched = 0;
    };

    const onPlaying = () => {
      since = performance.now();
      if (view || starting) return;
      starting = true;
      promoted = null;
      post({ type: "start", v: videoId, source: origin, list: playlist, t: el.currentTime, anon })
        ?.then((r) => (r.ok ? r.json() : null))
        .then((d: { view: string | null } | null) => (view = d?.view ?? null))
        .catch(() => {})
        .finally(() => (starting = false));
    };

    const onPause = () => {
      beat();
      since = 0;
    };

    const onTime = () => {
      const t = el.currentTime;
      if (!el.paused && duration > 0 && t >= last && t - last < 2) {
        const from = Math.min(99, Math.floor((last / duration) * 100));
        const to = Math.min(99, Math.floor((t / duration) * 100));
        for (let b = from; b <= to; b++) if (!sent.has(b)) fresh.add(b);
      }
      last = t;
    };

    const onSeeked = () => (last = el.currentTime);
    const onHide = () => document.visibilityState === "hidden" && beat(true);
    const timer = setInterval(() => !el.paused && beat(), 10000);

    el.addEventListener("playing", onPlaying);
    el.addEventListener("pause", onPause);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("seeked", onSeeked);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      beat();
      clearInterval(timer);
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("seeked", onSeeked);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [media, videoId, duration, from, anon]);
}
