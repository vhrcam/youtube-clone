"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { MenuDivider, MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { useDisplayLanguage } from "@/components/Translate";
import { setLocation, setRestrictedMode, setTheme, signOut } from "@/lib/actions/account";
import { setLanguage } from "@/lib/actions/language";
import { DISPLAY_LANGUAGES, displayName } from "@/lib/displayLanguages";
import { formatSubscribers } from "@/lib/format";
import { regionName, regionsByName } from "@/lib/regions";
import { ROLES } from "@/lib/roles";
import type { AccountChannel, SignedInAccount } from "@/lib/session";
import { useLocationCode } from "./CountryCode";
import { openFeedback } from "./FeedbackPanel";
import { openHelp } from "./HelpPanel";
import { openShortcuts } from "./ShortcutsDialog";
import useSwitchAccount from "./useSwitchAccount";

type Me = { name: string; avatar: string | null; handle: string | null; studio: string | null; theme: "device" | "dark" | "light" };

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

const restrictedOn = () => /(?:^|; )restricted=1(?:;|$)/.test(document.cookie);

function currentTheme(): Me["theme"] {
  const m = document.cookie.match(/(?:^|; )theme=([^;]*)/);
  return (m?.[1] as Me["theme"]) ?? "device";
}

export function AccountRow({ name, detail, avatar, active, onClick }: { name: string; detail: string; avatar: string | null; active: boolean; onClick: () => void }) {
  return (
    <button role="menuitem" onClick={onClick} className="flex w-full items-center gap-4 px-4 py-2 text-left hover:bg-hover">
      <Avatar src={avatar} name={name} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm leading-5">{name}</span>
        <span className="block truncate text-xs leading-[18px] text-muted">{detail}</span>
      </span>
      {active && <Icon name="check" />}
    </button>
  );
}

export default function AccountMenu({ me, accounts = [] }: { me: Me | null; accounts?: SignedInAccount[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<"main" | "appearance" | "accounts" | "restricted" | "language" | "location">("main");
  const region = useLocationCode();
  const language = useDisplayLanguage();
  const [restricted, setRestricted] = useState(false);
  const [theme, setLocalTheme] = useState<Me["theme"]>(me?.theme ?? "device");
  const close = useCallback(() => {
    setOpen(false);
    setPage("main");
  }, []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const leave = async () => {
    await signOut();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the signed-in pages kept in memory
    location.assign("/");
  };

  const switchAccount = useSwitchAccount();
  const switchTo = async (account: SignedInAccount, channel?: AccountChannel) => {
    const handle = channel?.handle ?? null;
    if (account.active && handle === me?.handle && handle === me?.studio) return close();
    await switchAccount(account.id, channel);
  };

  const choose = (t: Me["theme"]) => {
    setLocalTheme(t);
    applyTheme(t);
    setTheme(t);
    close();
  };

  return (
    <div ref={ref} className="relative">
      {me ? (
        <button
          aria-label="Account menu"
          onClick={() => {
            if (open) return close();
            setRestricted(restrictedOn());
            setOpen(true);
          }}
          className="flex size-10 items-center justify-center rounded-full"
        >
          <Avatar src={me.avatar} name={me.name} size={32} />
        </button>
      ) : (
        <button
          aria-label="Settings"
          onClick={() => {
            if (open) return close();
            setLocalTheme(currentTheme());
            setRestricted(restrictedOn());
            setOpen(true);
          }}
          className="flex size-10 items-center justify-center rounded-full hover:bg-hover active:bg-press"
        >
          <Icon name="more" />
        </button>
      )}
      {open && page === "main" && (
        <MenuPanel className="top-11 right-0 max-sm:fixed max-sm:top-[52px] max-sm:right-2 max-h-[calc(100vh-72px)] w-[300px]">
          {me && (
            <>
              <div className="flex gap-4 px-4 pt-2 pb-2">
                <Avatar src={me.avatar} name={me.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p translate="no" className="truncate text-base leading-[22px]">{me.name}</p>
                  {me.handle && <p translate="no" className="truncate text-base leading-[22px]">@{me.handle}</p>}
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
              <MenuItem href="/myaccount" icon={<Icon name="account" />}>
                Google Account
              </MenuItem>
              <MenuItem onClick={() => setPage("accounts")} icon={<Icon name="switchAccount" />} end={<Icon name="chevronRight" />}>
                Switch account
              </MenuItem>
              <MenuItem onClick={leave} icon={<Icon name="signOut" />}>
                Sign out
              </MenuItem>
              <MenuDivider />
              <MenuItem href="/studio" icon={<Icon name="yourVideos" />}>
                YouTube Studio
              </MenuItem>
              <MenuItem href="/paid_memberships" icon={<Icon name="purchases" />}>
                Purchases and memberships
              </MenuItem>
              <MenuDivider />
            </>
          )}
          <MenuItem href="/yourdata" icon={<Icon name="yourData" />}>
            Your data in YouTube
          </MenuItem>
          <MenuItem onClick={() => setPage("appearance")} icon={<Icon name="appearance" />} end={<Icon name="chevronRight" />}>
            {`Appearance: ${THEME_LABEL[theme]}`}
          </MenuItem>
          <MenuItem onClick={() => setPage("language")} icon={<Icon name="language" />} end={<Icon name="chevronRight" />}>
            Display language: <span translate="no">{displayName(language)}</span>
          </MenuItem>
          <MenuItem onClick={() => setPage("restricted")} icon={<Icon name="restricted" />} end={<Icon name="chevronRight" />}>
            {`Restricted Mode: ${restricted ? "On" : "Off"}`}
          </MenuItem>
          <MenuItem onClick={() => setPage("location")} icon={<Icon name="globe" />} end={<Icon name="chevronRight" />}>
            Location: {regionName(region)}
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
          <MenuItem href="/reporthistory" icon={<Icon name="flag" />}>
            Report history
          </MenuItem>
          <MenuDivider />
          <MenuItem
            icon={<Icon name="help" />}
            onClick={() => {
              close();
              openHelp();
            }}
          >
            Help
          </MenuItem>
          <MenuItem
            icon={<Icon name="feedback" />}
            onClick={() => {
              close();
              openFeedback();
            }}
          >
            Send feedback
          </MenuItem>
        </MenuPanel>
      )}
      {open && page === "appearance" && (
        <MenuPanel className="top-11 right-0 max-sm:fixed max-sm:top-[52px] max-sm:right-2 w-[300px] pt-0">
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
      {open && page === "language" && (
        <MenuPanel className="top-11 right-0 max-sm:fixed max-sm:top-[52px] max-sm:right-2 max-h-[calc(100vh-72px)] w-[300px] pt-0">
          <div className="sticky top-0 flex h-12 items-center gap-3 border-b border-divider bg-menu px-2">
            <button aria-label="Back" onClick={() => setPage("main")} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="back" />
            </button>
            <span className="text-base">Display language</span>
          </div>
          <div translate="no">
            {DISPLAY_LANGUAGES.map(([code, name]) => (
              <MenuItem
                key={code}
                onClick={async () => {
                  await setLanguage(code);
                  location.reload();
                }}
                icon={code === language ? <Icon name="check" /> : <span />}
              >
                {name}
              </MenuItem>
            ))}
          </div>
        </MenuPanel>
      )}
      {open && page === "location" && (
        <MenuPanel className="top-11 right-0 max-sm:fixed max-sm:top-[52px] max-sm:right-2 max-h-[calc(100vh-72px)] w-[300px] pt-0">
          <div className="sticky top-0 flex h-12 items-center gap-3 border-b border-divider bg-menu px-2">
            <button aria-label="Back" onClick={() => setPage("main")} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="back" />
            </button>
            <span className="text-base">Choose your location</span>
          </div>
          {regionsByName().map((r) => (
            <MenuItem
              key={r.code}
              onClick={async () => {
                await setLocation(r.code);
                location.reload();
              }}
              icon={r.code === region ? <Icon name="check" /> : <span />}
            >
              {r.name}
            </MenuItem>
          ))}
        </MenuPanel>
      )}
      {open && page === "restricted" && (
        <MenuPanel className="top-11 right-0 max-sm:fixed max-sm:top-[52px] max-sm:right-2 w-[300px] pt-0">
          <div className="flex h-12 items-center gap-3 border-b border-divider px-2">
            <button aria-label="Back" onClick={() => setPage("main")} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="back" />
            </button>
            <span className="text-base">Restricted Mode</span>
          </div>
          <p className="px-4 pt-4 text-sm leading-5 text-muted">This helps hide potentially mature videos. No filter is 100% accurate.</p>
          <p className="px-4 pt-3 text-sm leading-5 text-muted">This setting only applies to this browser.</p>
          <label className="flex cursor-pointer items-center justify-between gap-4 px-4 pt-4 pb-3">
            <span className="text-sm font-medium uppercase">Activate Restricted Mode</span>
            <input
              type="checkbox"
              role="switch"
              checked={restricted}
              onChange={async (e) => {
                setRestricted(e.target.checked);
                await setRestrictedMode(e.target.checked);
                location.reload();
              }}
              className="peer sr-only"
            />
            <span className="relative h-3.5 w-9 shrink-0 rounded-full bg-[#909090] transition-colors peer-checked:bg-[#065fd4]/50 after:absolute after:top-1/2 after:left-0 after:size-5 after:-translate-y-1/2 after:rounded-full after:bg-[#f1f1f1] after:shadow after:transition-transform peer-checked:after:translate-x-4 peer-checked:after:bg-[#065fd4]" />
          </label>
        </MenuPanel>
      )}
      {open && page === "accounts" && (
        <MenuPanel className="top-11 right-0 max-sm:fixed max-sm:top-[52px] max-sm:right-2 max-h-[calc(100vh-72px)] w-[300px] pt-0">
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
              {!a.channels.some((c) => c.home) && <AccountRow name={a.name} detail="No channel" avatar={null} active={a.active && !me?.handle} onClick={() => switchTo(a)} />}
              {a.channels.map((c) => (
                <AccountRow
                  key={c.id}
                  name={c.name}
                  detail={`@${c.handle} • ${c.role === "owner" ? formatSubscribers(c.subscribers) : ROLES[c.role].label}`}
                  avatar={c.avatar}
                  active={a.active && c.handle === me?.handle}
                  onClick={() => switchTo(a, c)}
                />
              ))}
            </div>
          ))}
          <Link href="/channel_switcher" onClick={close} className="block px-4 pt-2 pb-3 text-sm leading-5 text-blue">
            View all channels
          </Link>
          <MenuDivider />
          <MenuItem href={`/signin?add=1&next=${encodeURIComponent(pathname)}`} icon={<Icon name="add" />}>
            Add account
          </MenuItem>
          <MenuItem onClick={leave} icon={<Icon name="signOut" />}>
            Sign out
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}
