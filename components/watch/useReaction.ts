"use client";

import { useEffect, useState } from "react";
import { reactToVideo } from "@/lib/actions/watch";
import type { Reaction } from "@/lib/reactions";
import { announceReaction } from "./events";

export function useReaction(videoId: string, initial: Reaction) {
  const [value, setValue] = useState<Reaction>(initial);

  useEffect(() => {
    const onReacted = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; value: Reaction }>).detail;
      if (detail.videoId === videoId) setValue(detail.value);
    };
    window.addEventListener("yt:reacted", onReacted);
    return () => window.removeEventListener("yt:reacted", onReacted);
  }, [videoId]);

  const react = (v: 1 | -1) => {
    const next = value === v ? 0 : v;
    announceReaction(videoId, next);
    reactToVideo(videoId, next).catch(() => announceReaction(videoId, value));
  };

  return [value, react] as const;
}

export const likeLabel = (showLikes: boolean, count: number) => (showLikes ? `like this video along with ${count.toLocaleString("en-US")} other people` : "I like this");

export const likeCount = (likes: number, initial: Reaction, value: Reaction) => likes - (initial === 1 ? 1 : 0) + (value === 1 ? 1 : 0);

export const LIKE_CARD = { 1: "Like this video?", [-1]: "Don't like this video?" } as const;
