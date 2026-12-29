"use client";

import { useSyncExternalStore } from "react";

let times: ReadonlyMap<string, number> = new Map();
const listeners = new Set<() => void>();
const current = () => times;

export function markFinished(videoId: string) {
  times = new Map(times).set(videoId, Date.now());
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

export function useFinished(done: string[], since: number) {
  const here = useSyncExternalStore(subscribe, current, current);
  return new Set([...done, ...[...here].flatMap(([id, at]) => (at > since ? [id] : []))]);
}
