"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { moveFocus, Toggle } from "./SettingsMenu";

export type ContextItem = { label: string; icon: ReactNode; checked?: boolean };

type Props = { x: number; y: number; width: number; height: number; items: ContextItem[]; onPick: (label: string) => void; onClose: (outside: boolean) => void };

export default function ContextMenu({ x, y, width, height, items, onPick, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && onClose(true);
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [onClose]);

  useEffect(() => ref.current!.focus({ preventScroll: true }), []);

  const h = 16 + items.length * 40;
  return (
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      onKeyDown={moveFocus}
      className="absolute z-[80] w-max rounded-xl bg-black/60 py-2 outline-none text-[13px] leading-4 font-medium text-[#eee]"
      style={{ left: Math.max(0, Math.min(x + 1, width - 310)), top: Math.max(0, Math.min(y + 1, height - h)) }}
    >
      {items.map((item) => (
        <button
          key={item.label}
          role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
          aria-checked={item.checked}
          className="flex h-10 w-full items-center text-left hover:bg-white/10"
          onClick={() => {
            onClose(false);
            onPick(item.label);
          }}
        >
          <span className="grid w-11 shrink-0 place-items-center px-2.5 [&>svg]:size-6">{item.icon}</span>
          <span className="flex-1 pr-[15px] whitespace-nowrap">{item.label}</span>
          <span className="shrink-0 px-[15px]">{item.checked !== undefined ? <Toggle on={item.checked} /> : <span className="block w-6" />}</span>
        </button>
      ))}
    </div>
  );
}
