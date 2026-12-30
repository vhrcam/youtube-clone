"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Icon } from "@/components/icons";

export default function Modal({ label, onClose, className = "", scrim = "bg-scrim", children }: { label: string; onClose: () => void; className?: string; scrim?: string; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={`fixed inset-0 z-[2300] flex items-center justify-center p-4 ${scrim}`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label={label} className={`relative max-h-full max-w-full rounded-xl bg-menu ${className}`}>
        {children}
      </div>
    </div>
  );
}

export function Confirm({
  title,
  action,
  cancel = "Cancel",
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  action: string;
  cancel?: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    await onConfirm();
    onClose();
  };
  return (
    <Modal label={title} onClose={onClose} className="w-[460px]">
      <h2 className="px-6 pt-6 pb-4 text-xl font-bold">{title}</h2>
      <div className="space-y-4 px-6 text-sm leading-5 text-muted">{children}</div>
      <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
        <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
          {cancel}
        </button>
        <button disabled={busy} onClick={confirm} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover disabled:text-muted">
          {action}
        </button>
      </div>
    </Modal>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="Cancel" className="absolute top-[7px] right-2 grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press" onClick={onClick}>
      <Icon name="close" />
    </button>
  );
}
