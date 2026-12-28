"use client";

import { type ReactNode, useId, useRef } from "react";
import { Icon } from "@/components/icons";

export type Choice = { text: string; on?: boolean; disabled?: boolean; onPick: () => void };

export default function Popup({ label, choices, disabled = false, className, children }: { label: string; choices: Choice[]; disabled?: boolean; className: string; children: ReactNode }) {
  const id = `popup${useId().replace(/\W/g, "")}`;
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" popoverTarget={id} aria-label={label} aria-haspopup="menu" disabled={disabled} onPointerDown={(e) => e.stopPropagation()} style={{ anchorName: `--${id}` }} className={className}>
        {children}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block, flip-inline, flip-block flip-inline" }}
        className="m-0 my-1 min-w-32 rounded-xl bg-menu py-3 text-sm text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {choices.map(({ text, on, disabled, onPick }) => (
          <button
            key={text}
            type="button"
            role={on === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={on}
            disabled={disabled}
            onClick={() => {
              if (on === undefined) menu.current?.hidePopover();
              onPick();
            }}
            className="flex h-7 w-full items-center gap-3 px-6 text-left outline-none enabled:hover:bg-hover enabled:focus-visible:bg-hover disabled:text-muted disabled:opacity-60"
          >
            {on !== undefined && <span className="size-4">{on && <Icon name="check" size={16} />}</span>}
            {text}
          </button>
        ))}
      </div>
    </>
  );
}
