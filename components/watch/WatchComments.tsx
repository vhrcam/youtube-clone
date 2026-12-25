"use client";

import { type ComponentProps, useSyncExternalStore } from "react";
import Comments from "@/components/comments/Comments";
import { playerStore, setComments } from "@/components/player/store";
import { useOtherPanels } from "./useOtherPanels";

const NONE: string[] = [];
const close = () => setComments(false);
const panel = { onClose: close };

export default function WatchComments(props: Omit<ComponentProps<typeof Comments>, "panel">) {
  const open = useSyncExternalStore(playerStore.subscribe, () => playerStore.get().comments, () => false);

  useOtherPanels(open, NONE, close);

  return (
    <div data-open={open || undefined} className={open ? "h-full overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20" : undefined}>
      <Comments {...props} panel={open ? panel : undefined} />
    </div>
  );
}
