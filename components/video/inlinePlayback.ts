import { useSyncExternalStore } from "react";
import { keep, stored } from "@/components/player/store";

let on = stored("player-previews", true);
const listeners = new Set<() => void>();

export function setInlinePlayback(value: boolean) {
  on = value;
  keep("player-previews", value);
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useInlinePlayback = () => useSyncExternalStore(subscribe, () => on, () => false);
