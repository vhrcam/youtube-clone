import "server-only";

type Listener = (event: string, data: unknown) => void;
type Hub = { topics: Map<string, Set<Listener>>; peers: Map<string, Set<string>>; hosts: Map<string, number> };

const g = globalThis as typeof globalThis & { __ytHub?: Hub };
const hub = (g.__ytHub ??= { topics: new Map(), peers: new Map(), hosts: new Map() });
hub.hosts ??= new Map();

export function publish(topic: string, event: string, data: unknown) {
  for (const listener of hub.topics.get(topic) ?? []) listener(event, data);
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

export function viewerCount(videoId: string) {
  return hub.peers.get(videoId)?.size ?? 0;
}

export function addViewer(videoId: string, peerId: string) {
  if (!hub.peers.has(videoId)) hub.peers.set(videoId, new Set());
  hub.peers.get(videoId)!.add(peerId);
  return viewerCount(videoId);
}

export function removeViewer(videoId: string, peerId: string) {
  hub.peers.get(videoId)?.delete(peerId);
  return viewerCount(videoId);
}

export function clearViewers(videoId: string) {
  hub.peers.delete(videoId);
}

export const hasHost = (videoId: string) => Boolean(hub.hosts.get(videoId));

export function hostConnected(videoId: string) {
  hub.hosts.set(videoId, (hub.hosts.get(videoId) ?? 0) + 1);
}

export function hostDisconnected(videoId: string, onGone: () => void) {
  hub.hosts.set(videoId, Math.max(0, (hub.hosts.get(videoId) ?? 1) - 1));
  setTimeout(() => {
    if (!hub.hosts.get(videoId)) {
      hub.hosts.delete(videoId);
      onGone();
    }
  }, 30_000);
}
