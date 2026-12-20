"use client";

import { type ReactNode, useEffect } from "react";

export default function GDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label={label} className="max-h-full w-[min(560px,100%)] overflow-y-auto rounded-[28px] bg-white p-6 shadow-xl dark:bg-[#2d2f31]">
        {children}
      </div>
    </div>
  );
}
