export type ListNav = { videoId: string; next: string | null; prev: string | null };

const listeners = new Set<() => void>();
let nav: ListNav | null = null;

export const listStore = {
  get: () => nav,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export function setListNav(next: ListNav | null) {
  nav = next;
  for (const listener of listeners) listener();
}
