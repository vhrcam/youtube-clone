"use client";

import { useEffect } from "react";

function place(el: HTMLElement) {
  el.style.translate = "";
  const { top, bottom } = el.getBoundingClientRect();
  const y = bottom > window.innerHeight ? Math.max(window.innerHeight - bottom, -top) : Math.max(0, -top);
  if (y) el.style.translate = `0 ${y}px`;
}

export default function KeepInView() {
  useEffect(() => {
    const sizes = new ResizeObserver((list) => list.forEach((change) => place(change.target as HTMLElement)));
    const onToggle = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.popover !== "auto") return;
      if ((e as ToggleEvent).newState === "open") sizes.observe(el);
      else {
        sizes.unobserve(el);
        el.style.translate = "";
      }
    };
    document.addEventListener("toggle", onToggle, true);
    document.querySelectorAll("[popover=auto]:popover-open").forEach((el) => sizes.observe(el));
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      sizes.disconnect();
    };
  }, []);
  return null;
}
