import "server-only";

type Listener = (topic: string, event: string, data: unknown, id: number) => void;
type Hub = { topics: Map<string, Set<Listener>>; viewers: Map<string, Map<string, number>>; reactions?: Map<string, number[]>; streams?: Set<() => void>; last: number };

const LEAVE_MS = 5000;
const REACTIONS_MS = 1000;

const g = globalThis as typeof globalThis & { __ytLive?: Hub };
const hub: Hub = (g.__ytLive ??= { topics: new Map(), viewers: new Map(), last: 0 });

export function publish(topic: string, event: string, data: unknown) {
  hub.last = Math.max(hub.last + 1, Date.now());
  for (const listener of hub.topics.get(topic) ?? []) listener(topic, event, data, hub.last);
}

export function subscribe(topics: string[], listener: Listener) {
  for (const topic of topics) {
    if (!hub.topics.has(topic)) hub.topics.set(topic, new Set());
    hub.topics.get(topic)!.add(listener);
  }
  return () => {
    for (const topic of topics) {
      const set = hub.topics.get(topic);
      set?.delete(listener);
      if (set && !set.size) hub.topics.delete(topic);
    }
  };
}

export function untilStop(leave: () => void) {
  const streams = (hub.streams ??= new Set());
  streams.add(leave);
  return () => void streams.delete(leave);
}

export const closeStreams = () => hub.streams?.forEach((leave) => leave());

export const viewerCount = (videoId: string) => hub.viewers.get(videoId)?.size ?? 0;

export const clearViewers = (videoId: string) => hub.viewers.delete(videoId);

export const announceViewers = (videoId: string) => publish(`live:${videoId}`, "viewers", { count: viewerCount(videoId) });

export function react(videoId: string, kind: number, count: number) {
  const waiting = (hub.reactions ??= new Map());
  const counts = waiting.get(videoId);
  if (counts) return void (counts[kind] = (counts[kind] ?? 0) + count);
  const fresh: number[] = [];
  fresh[kind] = count;
  waiting.set(videoId, fresh);
  setTimeout(() => {
    waiting.delete(videoId);
    publish(`live:${videoId}`, "reactions", { counts: Array.from(fresh, (n) => n ?? 0) });
  }, REACTIONS_MS);
}

export function watch(videoId: string, peer: string) {
  const here = hub.viewers.get(videoId) ?? new Map<string, number>();
  hub.viewers.set(videoId, here);
  here.set(peer, (here.get(peer) ?? 0) + 1);
  announceViewers(videoId);
  return () => {
    setTimeout(() => {
      const left = (here.get(peer) ?? 1) - 1;
      if (left) return here.set(peer, left);
      here.delete(peer);
      if (hub.viewers.get(videoId) !== here) return;
      if (!here.size) hub.viewers.delete(videoId);
      announceViewers(videoId);
    }, LEAVE_MS);
  };
}
