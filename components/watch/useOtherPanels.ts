"use client";

import { useEffect, useEffectEvent } from "react";

const PANELS = ["yt:clip", "yt:products", "yt:chapters", "yt:transcript"];

export function useOtherPanels(open: boolean, own: string[], close: () => void) {
  const onPanel = useEffectEvent((e: Event) => {
    if (!own.includes(e.type)) close();
  });

  useEffect(() => {
    if (!open) return;
    for (const name of PANELS) window.addEventListener(name, onPanel);
    return () => {
      for (const name of PANELS) window.removeEventListener(name, onPanel);
    };
  }, [open]);
}
