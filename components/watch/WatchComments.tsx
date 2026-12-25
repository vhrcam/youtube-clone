"use client";

import { type ComponentProps, useEffect, useSyncExternalStore } from "react";
import Comments from "@/components/comments/Comments";
import { playerStore, setComments } from "@/components/player/store";

const OTHERS = ["yt:chapters", "yt:transcript", "yt:products", "yt:clip"];
const close = () => setComments(false);
const panel = { onClose: close };

export default function WatchComments(props: Omit<ComponentProps<typeof Comments>, "panel">) {
  const open = useSyncExternalStore(playerStore.subscribe, () => playerStore.get().comments, () => false);

  useEffect(() => {
    if (!open) return;
    for (const name of OTHERS) window.addEventListener(name, close);
    return () => {
      for (const name of OTHERS) window.removeEventListener(name, close);
    };
  }, [open]);

  return (
    <div data-open={open || undefined} className={open ? "h-full overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20" : undefined}>
      <Comments {...props} panel={open ? panel : undefined} />
    </div>
  );
}
