"use client";

import { useEffect } from "react";

export default function KeepInView() {
  useEffect(() => {
    const onToggle = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.popover !== "auto") return;
      el.style.translate = "";
      if ((e as ToggleEvent).newState !== "open") return;
      const { top, bottom } = el.getBoundingClientRect();
      const y = bottom > window.innerHeight ? Math.max(window.innerHeight - bottom, -top) : Math.max(0, -top);
      if (y) el.style.translate = `0 ${y}px`;
    };
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, []);
  return null;
}
