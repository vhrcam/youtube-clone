"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { openHelp } from "@/components/shell/HelpPanel";
import { StudioLogo } from "@/components/Logo";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import AccountMenu from "@/components/shell/AccountMenu";
import type { SignedInAccount } from "@/lib/session";
import { Only } from "./Access";
import { openUpload } from "./events";
import NewShow from "./playlists/NewShow";
import PlaylistDialog from "./playlists/PlaylistDialog";
import { secondary } from "./styles";
import { useGate } from "./useGate";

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
  const canPodcast = useGate("podcasts");
  const [making, setMaking] = useState<"playlist" | "podcast" | "course" | null>(null);
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 bg-studio-bg px-4 sm:gap-4 lg:pl-6">
      <button
        aria-label="Menu"
        onClick={() => (matchMedia("(width >= 64rem)").matches ? document.documentElement.toggleAttribute("data-mini-nav") : window.dispatchEvent(new CustomEvent("studio:nav")))}
        className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover"
      >
        <Icon name="menu" />
      </button>
      <Link href="/studio" aria-label="YouTube Studio" className="shrink-0">
        <StudioLogo />
      </Link>
      <div className="mx-auto hidden w-full max-w-[450px] md:block">
        <Only ability="view">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/studio/content?q=${encodeURIComponent(q.trim())}`);
            }}
            className="flex h-10 items-center gap-4 rounded-full bg-chip px-4"
          >
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search across your channel" aria-label="Search across your channel" className="h-full flex-1 bg-transparent outline-none placeholder:text-muted" />
          </form>
        </Only>
      </div>
      <button onClick={openHelp} aria-label="Help" className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover md:ml-0">
        <Icon name="help" />
      </button>
      <Only>
        <div ref={ref} className="relative shrink-0">
          <button onClick={() => setOpen(!open)} aria-label="Create" className={`${secondary} px-1.5 sm:pr-4 sm:pl-2.5`}>
            <Icon name="add" />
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
              <MenuItem href={`/@${me?.studio}/posts`} icon={<Icon name="createPost" />}>
                Create post
              </MenuItem>
              {(["playlist", "podcast", "course"] as const).map((kind) => (
                <MenuItem
                  key={kind}
                  icon={<Icon name={`${kind}s`} />}
                  onClick={() => {
                    close();
                    if (kind !== "podcast" || canPodcast()) setMaking(kind);
                  }}
                >
                  {`New ${kind}`}
                </MenuItem>
              ))}
            </MenuPanel>
          )}
        </div>
      </Only>
      <AccountMenu me={me} accounts={accounts} />
      {making === "playlist" ? <PlaylistDialog onClose={() => setMaking(null)} /> : making && <NewShow format={making} onClose={() => setMaking(null)} />}
    </header>
  );
}
