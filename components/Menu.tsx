"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";

export function useDismiss<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

export function fit(el: HTMLElement | null) {
  if (!el) return;
  let [top, right, bottom, left] = [0, document.documentElement.clientWidth, window.innerHeight, 0];
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).overflow === "visible") continue;
    const r = p.getBoundingClientRect();
    [top, right, bottom, left] = [Math.max(top, r.top), Math.min(right, r.right), Math.min(bottom, r.bottom), Math.max(left, r.left)];
  }
  const box = el.getBoundingClientRect();
  const at = el.parentElement!.getBoundingClientRect();
  if (box.bottom > bottom) {
    const above = at.top - top;
    if (above > bottom - at.bottom) Object.assign(el.style, { top: "auto", bottom: "100%" }, box.height > above && { maxHeight: `${above}px` });
    else el.style.maxHeight = `${bottom - box.top}px`;
  } else if (box.top < top) el.style.maxHeight = `${box.bottom - top}px`;
  const shift = box.left < left ? left - box.left : Math.min(0, right - box.right);
  if (shift) el.style.translate = `${shift}px`;
}

export function MenuPanel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div ref={fit} role="menu" className={`absolute z-[2100] overflow-y-auto rounded-xl bg-menu py-2 shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:shadow-none ${className}`}>
      {children}
    </div>
  );
}

type PopMenuProps = { label?: string; icon?: React.ReactNode; button?: string; menu?: string; align?: "left" | "right"; className?: string; children: React.ReactNode };

export function PopMenu({
  label = "Action menu",
  icon = <Icon name="more" />,
  button = "grid size-10 place-items-center rounded-full active:bg-press",
  menu = "min-w-[220px]",
  align = "right",
  className = "relative",
  children,
}: PopMenuProps) {
  const id = `menu${useId().replace(/\W/g, "")}`;
  const [open, setOpen] = useState(false);
  return (
    <div data-open={open || undefined} className={className}>
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} popoverTarget={id} style={{ anchorName: `--${id}` }} className={button}>
        {icon}
      </button>
      <div
        id={id}
        role="menu"
        popover="auto"
        onBeforeToggle={(e) => setOpen(e.newState === "open")}
        onClick={(e) => e.currentTarget.hidePopover()}
        style={{ positionAnchor: `--${id}`, positionArea: align === "right" ? "bottom span-left" : "bottom span-right", positionTryFallbacks: "flip-block, flip-inline, flip-block flip-inline, bottom, top" }}
        className={`m-0 max-h-dvh w-max overflow-y-auto rounded-xl bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:shadow-none ${menu}`}
      >
        {open && children}
      </div>
    </div>
  );
}

export function MenuItem({ icon, children, onClick, href, end }: { icon?: React.ReactNode; children: React.ReactNode; onClick?: () => void; href?: string; end?: React.ReactNode }) {
  const body = (
    <>
      {icon && <span className="mr-4 flex size-6 shrink-0 items-center justify-center">{icon}</span>}
      <span className="min-w-0 flex-1 truncate text-left">{children}</span>
      {end}
    </>
  );
  const cls = "flex h-10 w-full items-center px-4 text-sm hover:bg-hover";
  return href ? (
    <a role="menuitem" href={href} className={cls}>
      {body}
    </a>
  ) : (
    <button role="menuitem" type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

export const MenuDivider = () => <div className="my-2 h-px bg-divider" />;
