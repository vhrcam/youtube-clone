"use client";

import { useEffect, useRef } from "react";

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

export function MenuPanel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="menu" className={`absolute z-[2100] overflow-y-auto rounded-xl bg-menu py-2 shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:shadow-none ${className}`}>
      {children}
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
