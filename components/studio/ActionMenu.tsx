"use client";

import { useId } from "react";
import { Icon } from "@/components/icons";

export default function ActionMenu({ label, className, children }: { label: string; className: string; children: React.ReactNode }) {
  const id = `actions${useId().replace(/\W/g, "")}`;
  return (
    <>
      <button type="button" popoverTarget={id} style={{ anchorName: `--${id}` }} className={className}>
        {label}
        <Icon name="chevronDown" size={20} />
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        onClick={(e) => e.currentTarget.hidePopover()}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-inline, flip-block" }}
        className="m-0 my-1 max-h-[min(480px,60vh)] min-w-[220px] overflow-y-auto rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {children}
      </div>
    </>
  );
}
