import "server-only";

type Listener = (topic: string, event: string, data: unknown, id: number) => void;
type Hub = { topics: Map<string, Set<Listener>>; viewers: Map<string, Map<string, number>>; last: number };

const LEAVE_MS = 5000;

const g = globalThis as typeof globalThis & { __ytLive?: Hub };
const hub = (g.__ytLive ??= { topics: new Map(), viewers: new Map(), last: 0 });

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

export const viewerCount = (videoId: string) => hub.viewers.get(videoId)?.size ?? 0;

export const clearViewers = (videoId: string) => hub.viewers.delete(videoId);

export const announceViewers = (videoId: string) => publish(`live:${videoId}`, "viewers", { count: viewerCount(videoId) });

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
