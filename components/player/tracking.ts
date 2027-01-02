"use client";

import { type RefObject, useEffect, useEffectEvent } from "react";
import { markFinished } from "./finished";

type Entry = { url: string | null; index: number; sameDocument: boolean };
type Nav = { entries(): Entry[]; currentEntry: Entry | null };

function previous() {
  const nav = (window as Window & { navigation?: Nav }).navigation;
  const now = nav?.currentEntry;
  const entries = nav?.entries() ?? [];
  const landed = now ? entries.find((e) => e.sameDocument)?.index === now.index : performance.getEntriesByType("navigation")[0]?.name === location.href;
  return landed ? document.referrer || null : entries[(now?.index ?? 0) - 1]?.url;
}

type Click = { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean };
type Origin = { source: string; detail?: string | null };

let opened: { source: string; videoId: string } | null = null;
export const openedFrom = (source: string, videoId: string, e?: Click) => {
  if (!e?.metaKey && !e?.ctrlKey && !e?.shiftKey) opened = { source, videoId };
};
export const fromAd = (videoId: string) => opened?.source === "ad" && opened.videoId === videoId;

function cameFrom(videoId: string): Origin {
  const prev = previous();
  const url = prev ? new URL(prev) : null;
  const here = url?.origin === location.origin;
  const before = here ? url.searchParams.get("v") : null;
  if (opened?.videoId === videoId) return { source: opened.source, detail: before };
  if (new URLSearchParams(location.search).has("list")) return { source: "playlist" };
  if (!url) return { source: "direct" };
  if (!here) return { source: "external", detail: url.hostname };
  const path = url.pathname;
  if (path === "/watch") return { source: "suggested", detail: before };
  if (path === "/results") return { source: "search", detail: url.searchParams.get("search_query") };
  if (path === "/playlist") return { source: "playlist" };
  if (path.startsWith("/shorts")) return { source: "shorts" };
  if (path.startsWith("/source/")) return { source: "sound" };
  return { source: path.startsWith("/@") || path.startsWith("/channel/") ? "channel" : "browse" };
}

const list = () => (location.pathname === "/watch" || location.pathname.startsWith("/embed/") ? new URLSearchParams(location.search).get("list") : null);

const post = (body: object, beacon = false) => {
  const data = JSON.stringify(body);
  if (beacon) navigator.sendBeacon("/api/watch", new Blob([data], { type: "application/json" }));
  else return fetch("/api/watch", { method: "POST", headers: { "content-type": "application/json" }, body: data, keepalive: true });
};

type Options = { short?: boolean; anon?: string; subtitles?: string | null };

export const countElement = (video: string, element: string, clicked = true) => navigator.sendBeacon("/api/impressions", JSON.stringify({ video, element, clicked }));

export function useViewTracking(media: RefObject<HTMLVideoElement | null>, videoId: string, duration: number, { short = false, anon, subtitles }: Options) {
  const reading = useEffectEvent(() => subtitles);
  useEffect(() => {
    const el = media.current;
    if (!el || !videoId) return;
    const origin = short && location.pathname !== `/shorts/${videoId}` ? { source: "shorts" } : cameFrom(videoId);
    const playlist = list();
    let view: string | null = null;
    let starting = false;
    let watched = 0;
    let since = 0;
    let last = el.currentTime;
    let part = -1;
    let parts: number[] = [];
    let starts: number[] = [];

    const tally = () => {
      if (!since) return;
      const now = performance.now();
      watched += (now - since) / 1000;
      since = now;
    };

    const beat = (beacon = false) => {
      tally();
      if (!view || (watched < 0.5 && !parts.length)) return;
      post({ type: "beat", view, v: videoId, t: el.currentTime, watched, parts, starts, subtitles: reading(), anon }, beacon)
        ?.then((r) => (r.ok ? r.json() : null))
        .then((d: { finished: boolean } | null) => d?.finished && markFinished(videoId))
        .catch(() => {});
      watched = 0;
      parts = [];
      starts = [];
    };

    const partAt = (t: number) => Math.min(99, Math.floor((t / duration) * 100));

    const onPlaying = () => {
      since = performance.now();
      if (view || starting) return;
      starting = true;
      opened = null;
      post({ type: "start", v: videoId, ...origin, list: playlist, t: el.currentTime, anon })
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
        if (part < 0) {
          part = partAt(last);
          parts.push(part);
          starts.push(part);
        }
        while (part < partAt(t)) parts.push(++part);
      }
      last = t;
    };

    const onSeeked = () => {
      last = el.currentTime;
      if (partAt(last) !== part) part = -1;
    };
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
  }, [media, videoId, duration, short, anon]);
}
