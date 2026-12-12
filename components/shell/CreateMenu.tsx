"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";

export default function CreateMenu() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`flex h-9 items-center gap-1.5 rounded-full pr-4 pl-2.5 text-sm font-medium ${open ? "bg-chip-hover" : "bg-chip hover:bg-chip-hover"}`}
      >
        <Icon name="add" />
        Create
      </button>
      {open && (
        <MenuPanel className="top-11 right-0 w-max min-w-[180px]">
          <MenuItem href="/studio/content?upload=1" icon={<Icon name="upload" />}>
            Upload video
          </MenuItem>
          <MenuItem href="/unavailable" icon={<Icon name="goLive" />}>
            Go live
          </MenuItem>
          <MenuItem href="/unavailable" icon={<Icon name="createPost" />}>
            Create post
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}
