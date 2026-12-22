"use client";

import { useEffect, useRef } from "react";

export type LiveHandler = (event: string, data: unknown) => void;

type Message = { topic: string; event: string; data: unknown; id: number };

const handlers = new Map<string, Set<LiveHandler>>();
const waiting = new Map<LiveHandler, "connected" | "reconnected">();
const replaced = new Set<EventSource>();
let source: EventSource | null = null;
let connected = "";
let peer = "";
let last = 0;
let timer = 0;
let delay = 1000;

function schedule(ms: number) {
  window.clearTimeout(timer);
  timer = window.setTimeout(connect, ms);
}

function greet() {
  const list = [...waiting];
  waiting.clear();
  for (const [handler, event] of list) handler(event, null);
}

function retire() {
  for (const old of replaced) old.close();
  replaced.clear();
}

function connect() {
  const topics = [...handlers.keys()].sort().join(",");
  if (topics === connected) {
    if (source?.readyState === EventSource.OPEN) greet();
    return;
  }
  connected = topics;
  if (source) replaced.add(source);
  source = topics ? open(topics) : null;
  if (!source) retire();
}

function open(topics: string) {
  peer ||= crypto.randomUUID();
  const next = new EventSource(`/api/live?peer=${peer}&topics=${encodeURIComponent(topics)}`);
  next.onopen = () => {
    if (source !== next) return;
    delay = 1000;
    retire();
    greet();
  };
  next.onmessage = (e: MessageEvent<string>) => {
    const { topic, event, data, id } = JSON.parse(e.data) as Message;
    if (id && id <= last) return;
    if (id) last = id;
    for (const handler of handlers.get(topic) ?? []) handler(event, data);
  };
  next.onerror = () => {
    if (source !== next) return;
    for (const set of handlers.values()) for (const handler of set) if (!waiting.has(handler)) waiting.set(handler, "reconnected");
    if (next.readyState !== EventSource.CLOSED) return;
    source = null;
    connected = "";
    delay = Math.min(delay * 2, 30_000);
    schedule(delay);
  };
  return next;
}

export function useLiveEvents(topics: string[], handler: LiveHandler, enabled = true) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  const key = topics.join(",");
  useEffect(() => {
    if (!enabled || !key) return;
    const names = key.split(",");
    const listen: LiveHandler = (event, data) => latest.current(event, data);
    for (const name of names) {
      if (!handlers.has(name)) handlers.set(name, new Set());
      handlers.get(name)!.add(listen);
    }
    waiting.set(listen, "connected");
    schedule(50);
    return () => {
      waiting.delete(listen);
      for (const name of names) {
        const set = handlers.get(name);
        set?.delete(listen);
        if (!set?.size) handlers.delete(name);
      }
      schedule(50);
    };
  }, [key, enabled]);
}
