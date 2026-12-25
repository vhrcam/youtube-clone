"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";

export default function CreateMenu({ handle }: { handle: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative max-[380px]:hidden">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Create"
        className={`flex h-9 items-center gap-1.5 rounded-full px-1.5 text-sm font-medium min-[657px]:pr-4 min-[657px]:pl-2.5 ${open ? "bg-chip-hover" : "bg-chip hover:bg-chip-hover"}`}
      >
        <Icon name="add" />
        <span className="hidden min-[657px]:inline">Create</span>
      </button>
      {open && (
        <MenuPanel className="top-11 right-0 w-max min-w-[180px]">
          <MenuItem href="/studio/content?upload=1" icon={<Icon name="upload" />}>
            Upload video
          </MenuItem>
          <MenuItem href="/studio/live" icon={<Icon name="goLive" />}>
            Go live
          </MenuItem>
          <MenuItem
            icon={<Icon name="createPost" />}
            onClick={() => {
              close();
              if (handle) router.push(`/@${handle}/posts`);
              else openCreateChannel();
            }}
          >
            Create post
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}
