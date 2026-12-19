"use client";

import { useEffect, useRef } from "react";

export type LiveHandler = (event: string, data: unknown) => void;

const EVENTS = ["ready", "join", "leave", "answer", "chat", "viewers", "started", "ended", "replay", "premiere", "removed", "chatSettings", "poll"];

export function useLiveEvents(topics: string[], handler: LiveHandler, enabled = true) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  const key = topics.join(",");
  useEffect(() => {
    if (!enabled || !key) return;
    const source = new EventSource(`/api/live?topics=${encodeURIComponent(key)}`);
    const listeners = EVENTS.map((name) => {
      const fn = (e: MessageEvent) => latest.current(name, JSON.parse(e.data));
      source.addEventListener(name, fn);
      return [name, fn] as const;
    });
    return () => {
      for (const [name, fn] of listeners) source.removeEventListener(name, fn);
      source.close();
    };
  }, [key, enabled]);
}

export function waitForIce(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      if (pc.iceGatheringState === "complete") {
        pc.removeEventListener("icegatheringstatechange", done);
        resolve();
      }
    };
    pc.addEventListener("icegatheringstatechange", done);
    setTimeout(resolve, 3000);
  });
}
