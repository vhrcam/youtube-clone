import { useEffect, useEffectEvent } from "react";

const open: object[] = [];

export function useEscape(close: () => void, on = true) {
  const onKey = useEffectEvent((e: KeyboardEvent, dialog: object) => {
    if (e.key !== "Escape" || open.at(-1) !== dialog || document.querySelector("[popover]:popover-open, [role=menu]:not([popover])")) return;
    e.stopPropagation();
    close();
  });
  useEffect(() => {
    if (!on) return;
    const dialog = {};
    const listen = (e: KeyboardEvent) => onKey(e, dialog);
    open.push(dialog);
    window.addEventListener("keydown", listen, true);
    return () => {
      open.splice(open.indexOf(dialog), 1);
      window.removeEventListener("keydown", listen, true);
    };
  }, [on]);
}
