"use client";

import { useId, useRef } from "react";
import { Icon } from "@/components/icons";
import { input } from "./styles";

export default function Select<T extends string | number>({
  label,
  name = label,
  value,
  options,
  onChange,
  empty = "Select",
  disabled,
  className = "",
}: {
  label?: string;
  name?: string;
  value: T;
  options: readonly (readonly [value: T, text: string])[];
  onChange: (value: T) => void;
  empty?: string;
  disabled?: boolean;
  className?: string;
}) {
  const id = `select${useId().replace(/\W/g, "")}`;
  const list = useRef<HTMLDivElement>(null);
  const text = options.find(([v]) => v === value)?.[1];
  const onKey = (e: React.KeyboardEvent) => {
    const items = [...list.current!.children] as HTMLElement[];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const key = e.key.toLowerCase();
    const next =
      key === "arrowdown" ? items[at + 1] : key === "arrowup" ? items[at - 1] : key.length === 1 ? [...items.slice(at + 1), ...items].find((el) => el.textContent?.toLowerCase().startsWith(key)) : null;
    if (!next || key === " ") return;
    e.preventDefault();
    next.focus();
  };
  return (
    <div className={`min-w-0 ${className}`}>
      <button type="button" disabled={disabled} popoverTarget={id} aria-label={name} aria-haspopup="listbox" style={{ anchorName: `--${id}` }} className={`${input} flex w-full items-center gap-3 py-2 pr-2 pl-3 text-left focus-visible:border-text disabled:opacity-50`}>
        <span className="min-w-0 flex-1">
          {label && <span className="block text-xs text-muted">{label}</span>}
          <span className={`block truncate text-base ${text ? "" : "text-muted"}`}>{text ?? empty}</span>
        </span>
        <Icon name="chevronDown" className="shrink-0" />
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="listbox"
        aria-label={name}
        onKeyDown={onKey}
        onToggle={(e) => e.newState === "open" && (e.currentTarget.querySelector<HTMLElement>("[aria-selected=true]") ?? (e.currentTarget.firstElementChild as HTMLElement))?.focus()}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block" }}
        className="m-0 my-1 max-h-[min(400px,50vh)] w-max max-w-[min(520px,calc(100vw-32px))] min-w-[anchor-size(width)] overflow-y-auto rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {options.map(([v, t]) => (
          <button
            key={v}
            type="button"
            role="option"
            aria-selected={v === value}
            onClick={() => {
              onChange(v);
              list.current?.hidePopover();
            }}
            className={`flex min-h-10 w-full items-center px-4 py-2 text-left text-sm outline-none hover:bg-hover focus-visible:bg-hover ${v === value ? "bg-chip" : ""}`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
