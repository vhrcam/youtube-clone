"use client";

import { useId } from "react";
import { Icon } from "@/components/icons";

export default function ActionMenu({ label, trigger, align = "left", disabled, className, children }: { label: string; trigger?: React.ReactNode; align?: "left" | "right"; disabled?: boolean; className: string; children: React.ReactNode }) {
  const id = `actions${useId().replace(/\W/g, "")}`;
  return (
    <>
      <button type="button" popoverTarget={id} aria-haspopup="menu" aria-label={trigger ? label : undefined} title={trigger ? label : undefined} disabled={disabled} style={{ anchorName: `--${id}` }} className={className}>
        {trigger ?? (
          <>
            {label}
            <Icon name="chevronDown" size={20} />
          </>
        )}
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        onClick={(e) => e.currentTarget.hidePopover()}
        style={{ positionAnchor: `--${id}`, positionArea: align === "left" ? "bottom span-right" : "bottom span-left", positionTryFallbacks: "flip-inline, flip-block" }}
        className="m-0 my-1 max-h-[min(480px,60vh)] min-w-[220px] overflow-y-auto rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {children}
      </div>
    </>
  );
}
