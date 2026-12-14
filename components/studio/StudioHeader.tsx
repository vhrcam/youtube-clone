"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { PlayMark } from "@/components/Logo";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import AccountMenu from "@/components/shell/AccountMenu";
import { openUpload } from "./events";

export default function StudioHeader({ me }: { me: { name: string; avatar: string | null; handle: string | null; theme: "device" | "dark" | "light" } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const [q, setQ] = useState("");
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-4 border-b border-studio-border bg-studio-card px-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
      <Link href="/studio" aria-label="YouTube Studio" className="flex items-center gap-1 pl-2">
        <PlayMark className="h-6 w-[34px]" />
        <span className="text-[22px] leading-none font-medium tracking-[-0.6px]">Studio</span>
      </Link>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/studio/content?q=${encodeURIComponent(q.trim())}`);
        }}
        className="mx-auto flex h-10 w-full max-w-[600px] items-center gap-3 rounded-sm border border-studio-border px-3 focus-within:border-blue"
      >
        <Icon name="search" className="text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search across your channel" aria-label="Search across your channel" className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted" />
      </form>
      <Link href="/studio/unavailable" aria-label="Help" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="help" />
      </Link>
      <div ref={ref} className="relative shrink-0">
        <button onClick={() => setOpen(!open)} className="flex h-9 items-center gap-2 rounded-sm border border-studio-border pr-4 pl-3 text-sm font-medium uppercase hover:bg-hover">
          <Icon name="add" className="text-[#cc0000]" />
          Create
        </button>
        {open && (
          <MenuPanel className="top-11 right-0 w-max min-w-[200px]">
            <MenuItem
              icon={<Icon name="upload" />}
              onClick={() => {
                close();
                openUpload();
              }}
            >
              Upload videos
            </MenuItem>
            <MenuItem href="/studio/unavailable" icon={<Icon name="goLive" />}>
              Go live
            </MenuItem>
            <MenuItem href="/studio/unavailable" icon={<Icon name="playlists" />}>
              New playlist
            </MenuItem>
          </MenuPanel>
        )}
      </div>
      <AccountMenu me={me} />
    </header>
  );
}
