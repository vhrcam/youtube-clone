"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { MenuDivider, MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { setTheme, signOut, switchAccount } from "@/lib/actions/account";
import { formatSubscribers } from "@/lib/format";
import type { SignedInAccount } from "@/lib/session";
import { openShortcuts } from "./ShortcutsDialog";

type Me = { name: string; avatar: string | null; handle: string | null; theme: "device" | "dark" | "light" };

const THEMES = [
  ["device", "Use device theme"],
  ["dark", "Dark theme"],
  ["light", "Light theme"],
] as const;

const THEME_LABEL = { device: "Device theme", dark: "Dark", light: "Light" };

function applyTheme(theme: Me["theme"]) {
  const dark = theme === "dark" || (theme === "device" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function currentTheme(): Me["theme"] {
  const m = document.cookie.match(/(?:^|; )theme=([^;]*)/);
  return (m?.[1] as Me["theme"]) ?? "device";
}

export default function AccountMenu({ me, accounts = [] }: { me: Me | null; accounts?: SignedInAccount[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<"main" | "appearance" | "accounts">("main");
  const [theme, setLocalTheme] = useState<Me["theme"]>(me?.theme ?? "device");
  const close = useCallback(() => {
    setOpen(false);
    setPage("main");
  }, []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const later = "/unavailable";

  const choose = (t: Me["theme"]) => {
    setLocalTheme(t);
    applyTheme(t);
    setTheme(t);
    close();
  };

  return (
    <div ref={ref} className="relative">
      {me ? (
        <button aria-label="Account menu" onClick={() => (open ? close() : setOpen(true))} className="flex size-10 items-center justify-center rounded-full">
          <Avatar src={me.avatar} name={me.name} size={32} />
        </button>
      ) : (
        <button
          aria-label="Settings"
          onClick={() => {
            if (open) return close();
            setLocalTheme(currentTheme());
            setOpen(true);
          }}
          className="flex size-10 items-center justify-center rounded-full hover:bg-hover active:bg-press"
        >
          <Icon name="more" />
        </button>
      )}
      {open && page === "main" && (
        <MenuPanel className="top-11 right-0 max-h-[calc(100vh-72px)] w-[300px]">
          {me && (
            <>
              <div className="flex gap-4 px-4 pt-2 pb-2">
                <Avatar src={me.avatar} name={me.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base leading-[22px]">{me.name}</p>
                  {me.handle && <p className="truncate text-base leading-[22px]">@{me.handle}</p>}
                  {me.handle ? (
                    <Link href={`/@${me.handle}`} onClick={close} className="mt-2 block text-sm leading-5 text-blue">
                      View your channel
                    </Link>
                  ) : (
                    <button
                      onClick={() => {
                        close();
                        openCreateChannel();
                      }}
                      className="mt-2 block text-sm leading-5 text-blue"
                    >
                      Create a channel
                    </button>
                  )}
                </div>
              </div>
              <MenuDivider />
              <MenuItem href={later} icon={<Icon name="account" />}>
                Google Account
              </MenuItem>
              <MenuItem onClick={() => setPage("accounts")} icon={<Icon name="switchAccount" />} end={<Icon name="chevronRight" />}>
                Switch account
              </MenuItem>
              <form action={signOut}>
                <button role="menuitem" className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover">
                  <span className="mr-4 flex size-6 items-center justify-center">
                    <Icon name="signOut" />
                  </span>
                  Sign out
                </button>
              </form>
              <MenuDivider />
              <MenuItem href="/studio" icon={<Icon name="yourVideos" />}>
                YouTube Studio
              </MenuItem>
              <MenuItem href={later} icon={<Icon name="purchases" />}>
                Purchases and memberships
              </MenuItem>
              <MenuDivider />
            </>
          )}
          <MenuItem href={later} icon={<Icon name="yourData" />}>
            Your data in YouTube
          </MenuItem>
          <MenuItem onClick={() => setPage("appearance")} icon={<Icon name="appearance" />} end={<Icon name="chevronRight" />}>
            Appearance: {THEME_LABEL[theme]}
          </MenuItem>
          <MenuItem href={later} icon={<Icon name="language" />} end={<Icon name="chevronRight" />}>
            Language: English
          </MenuItem>
          <MenuItem href={later} icon={<Icon name="restricted" />} end={<Icon name="chevronRight" />}>
            Restricted Mode: Off
          </MenuItem>
          <MenuItem href={later} icon={<Icon name="globe" />} end={<Icon name="chevronRight" />}>
            Location: United States
          </MenuItem>
          <MenuItem
            icon={<Icon name="keyboard" />}
            onClick={() => {
              close();
              openShortcuts();
            }}
          >
            Keyboard shortcuts
          </MenuItem>
          <MenuDivider />
          <MenuItem href="/account" icon={<Icon name="settings" />}>
            Settings
          </MenuItem>
          <MenuDivider />
          <MenuItem href={later} icon={<Icon name="help" />}>
            Help
          </MenuItem>
          <MenuItem href={later} icon={<Icon name="feedback" />}>
            Send feedback
          </MenuItem>
        </MenuPanel>
      )}
      {open && page === "appearance" && (
        <MenuPanel className="top-11 right-0 w-[300px] pt-0">
          <div className="flex h-12 items-center gap-3 border-b border-divider px-2">
            <button aria-label="Back" onClick={() => setPage("main")} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="back" />
            </button>
            <span className="text-base">Appearance</span>
          </div>
          <p className="px-4 pt-4 pb-2 text-xs text-muted">Setting applies to this browser only</p>
          {THEMES.map(([value, label]) => (
            <MenuItem key={value} onClick={() => choose(value)} icon={theme === value ? <Icon name="check" /> : <span />}>
              {label}
            </MenuItem>
          ))}
        </MenuPanel>
      )}
      {open && page === "accounts" && (
        <MenuPanel className="top-11 right-0 max-h-[calc(100vh-72px)] w-[300px] pt-0">
          <div className="flex h-12 items-center gap-3 border-b border-divider px-2">
            <button aria-label="Back" onClick={() => setPage("main")} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="back" />
            </button>
            <span className="text-base">Accounts</span>
          </div>
          {accounts.map((a) => (
            <div key={a.id} className="pt-3">
              <p className="truncate px-4 text-base leading-[22px]">{a.name}</p>
              <p className="truncate px-4 pb-1 text-sm leading-5 text-muted">{a.email}</p>
              <button
                role="menuitem"
                onClick={async () => {
                  if (a.active) return close();
                  const result = await switchAccount(a.id);
                  if ("ok" in result) location.reload();
                }}
                className="flex w-full items-center gap-4 px-4 py-2 text-left hover:bg-hover"
              >
                <Avatar src={a.avatar} name={a.name} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm leading-5">{a.name}</span>
                  <span className="block truncate text-xs leading-[18px] text-muted">
                    {a.handle ? `@${a.handle} • ${formatSubscribers(a.subscribers)}` : "No channel"}
                  </span>
                </span>
                {a.active && <Icon name="check" />}
              </button>
            </div>
          ))}
          <MenuDivider />
          <MenuItem href={`/signin?add=1&next=${encodeURIComponent(pathname)}`} icon={<Icon name="add" />}>
            Add account
          </MenuItem>
          <form action={signOut}>
            <button role="menuitem" className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover">
              <span className="mr-4 flex size-6 items-center justify-center">
                <Icon name="signOut" />
              </span>
              Sign out
            </button>
          </form>
        </MenuPanel>
      )}
    </div>
  );
}
