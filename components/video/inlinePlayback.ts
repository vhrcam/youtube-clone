import { useSyncExternalStore } from "react";

let on = true;
const listeners = new Set<() => void>();

export function setInlinePlayback(value: boolean) {
  on = value;
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useInlinePlayback = () => useSyncExternalStore(subscribe, () => on, () => false);
