"use client";

import { Icon } from "@/components/icons";

export const barButton = "flex h-9 shrink-0 items-center gap-1 rounded-full px-4 text-sm font-medium hover:bg-hover";

export default function SelectionBar({ count, onClear, children, below }: { count: number; onClear: () => void; children: React.ReactNode; below?: React.ReactNode }) {
  return (
    <div className="-mx-8 bg-chip px-8">
      <div className="flex h-14 items-center gap-1 overflow-x-auto text-sm">
        <span className="mr-3 shrink-0 font-medium">{`${count} selected`}</span>
        {children}
        <button type="button" aria-label="Clear selection" title="Clear selection" onClick={onClear} className="-mr-2 ml-auto flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      {below}
    </div>
  );
}
