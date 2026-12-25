"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { openHelp } from "@/components/shell/HelpPanel";
import { PlayMark } from "@/components/Logo";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import AccountMenu from "@/components/shell/AccountMenu";
import type { SignedInAccount } from "@/lib/session";
import { Only } from "./Access";
import { openUpload } from "./events";
import NewPlaylistDialog from "./NewPlaylistDialog";
import PodcastDialog from "./PodcastDialog";

export default function StudioHeader({
  me,
  accounts,
}: {
  me: React.ComponentProps<typeof AccountMenu>["me"];
  accounts: SignedInAccount[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const [q, setQ] = useState("");
  const [newList, setNewList] = useState(false);
  const [podcast, setPodcast] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 border-b border-studio-border bg-studio-card px-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)] sm:gap-4">
      <button aria-label="Menu" onClick={() => window.dispatchEvent(new CustomEvent("studio:nav"))} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover lg:hidden">
        <Icon name="menu" />
      </button>
      <Link href="/studio" aria-label="YouTube Studio" className="flex shrink-0 items-center gap-1 lg:pl-2">
        <PlayMark className="h-6 w-[34px]" />
        <span className="text-[22px] leading-none font-medium tracking-[-0.6px]">Studio</span>
      </Link>
      <div className="mx-auto hidden w-full max-w-[600px] md:block">
        <Only ability="view">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/studio/content?q=${encodeURIComponent(q.trim())}`);
            }}
            className="flex h-10 items-center gap-3 rounded-sm border border-studio-border px-3 focus-within:border-blue"
          >
            <Icon name="search" className="text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search across your channel" aria-label="Search across your channel" className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted" />
          </form>
        </Only>
      </div>
      <button onClick={openHelp} aria-label="Help" className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover md:ml-0">
        <Icon name="help" />
      </button>
      <Only>
        <div ref={ref} className="relative shrink-0">
          <button onClick={() => setOpen(!open)} aria-label="Create" className="flex h-9 items-center gap-2 rounded-sm border border-studio-border px-2 text-sm font-medium uppercase hover:bg-hover sm:pr-4 sm:pl-3">
            <Icon name="add" className="text-[#cc0000]" />
            <span className="hidden sm:inline">Create</span>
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
              <MenuItem href="/studio/live" icon={<Icon name="goLive" />}>
                Go live
              </MenuItem>
              <MenuItem
                icon={<Icon name="playlists" />}
                onClick={() => {
                  close();
                  setNewList(true);
                }}
              >
                New playlist
              </MenuItem>
              <MenuItem
                icon={<Icon name="podcasts" />}
                onClick={() => {
                  close();
                  setPodcast(true);
                }}
              >
                New podcast
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      </Only>
      <AccountMenu me={me} accounts={accounts} />
      {newList && <NewPlaylistDialog onClose={() => setNewList(false)} />}
      {podcast && <PodcastDialog onClose={() => setPodcast(false)} />}
    </header>
  );
}
