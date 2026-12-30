import { useEffect, useEffectEvent } from "react";

export function useSlash(action: () => void) {
  const run = useEffectEvent(action);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || document.fullscreenElement) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return;
      e.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
