"use client";

import { Icon } from "@/components/icons";
import { useEscape } from "@/components/useEscape";

export default function StudioDialog({
  over,
  title,
  width = 560,
  scroll = false,
  onClose,
  children,
  actions,
}: {
  over?: string;
  title: string;
  width?: number;
  scroll?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="flex max-h-full max-w-full flex-col rounded-2xl bg-studio-card" style={{ width }}>
        <div className="flex items-center justify-between gap-4 border-b border-studio-border py-3 pr-3 pl-6">
          <div className="min-w-0">
            {over && <p className="truncate text-xs">{over}</p>}
            <h2 className="text-xl font-medium">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className={`px-6 py-5 ${scroll ? "min-h-0 overflow-y-auto" : ""}`}>{children}</div>
        {actions && <div className="flex justify-end gap-2 border-t border-studio-border px-6 py-4">{actions}</div>}
      </div>
    </div>
  );
}
