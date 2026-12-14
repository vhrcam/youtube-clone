"use client";

import { type ReactNode, useEffect } from "react";
import { Icon } from "@/components/icons";
import SignInCard from "@/components/SignInCard";

export default function Modal({ label, onClose, className = "", children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label={label} className={`relative max-h-full max-w-full rounded-xl bg-menu ${className}`}>
        {children}
      </div>
    </div>
  );
}

export function SignInModal({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <SignInCard title={title} text={text} />
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="Cancel" className="absolute top-[7px] right-2 grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press" onClick={onClick}>
      <Icon name="close" />
    </button>
  );
}
