"use client";

import { useId } from "react";
import { Icon, type IconName } from "@/components/icons";

export type Option = [label: string, icon: IconName, onClick: () => void];

export default function Options({ name, options }: { name: string; options: Option[] }) {
  const id = `options${useId().replace(/\W/g, "")}`;
  return (
    <>
      <button type="button" popoverTarget={id} aria-label={name} title="Options" style={{ anchorName: `--${id}` }} className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        onClick={(e) => e.currentTarget.hidePopover()}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block, flip-inline" }}
        className="m-0 min-w-[180px] rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {options.map(([label, icon, onClick]) => (
          <button key={label} type="button" role="menuitem" onClick={onClick} className="flex h-10 w-full items-center gap-4 px-4 text-sm hover:bg-hover">
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
