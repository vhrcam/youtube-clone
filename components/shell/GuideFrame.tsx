"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";
import { PlayMark } from "@/components/Logo";
import { COPYRIGHT } from "@/lib/brand";
import { DESTINATIONS } from "@/lib/destinations";
import { openFeedback } from "./FeedbackPanel";
import { openHelp } from "./HelpPanel";
import { MastheadStartClient } from "./MastheadStartClient";
import { noGuidePage, useShell } from "./ShellProvider";

type Sub = { id: string; handle: string; name: string; avatar: string | null; fresh: boolean };
type Entry = { label: string; href: string; icon: IconName; active?: IconName; onClick?: () => void };

const MAIN: Entry[] = [
  { label: "Home", href: "/", icon: "home", active: "homeFilled" },
  { label: "Shorts", href: "/shorts", icon: "shorts", active: "shortsFilled" },
  { label: "Subscriptions", href: "/feed/subscriptions", icon: "subscriptions", active: "subscriptionsFilled" },
];

const YOU: Entry[] = [
  { label: "History", href: "/feed/history", icon: "history" },
  { label: "Playlists", href: "/feed/playlists", icon: "playlists" },
  { label: "Your videos", href: "/studio/content", icon: "yourVideos" },
  { label: "Watch later", href: "/playlist?list=WL", icon: "watchLater" },
  { label: "Liked videos", href: "/playlist?list=LL", icon: "liked" },
  { label: "Downloads", href: "/feed/downloads", icon: "download" },
];

const EXPLORE: Entry[] = DESTINATIONS.map((d) => ({ label: d.name, href: d.path, icon: d.icon }));

const MORE = [
  { label: "YouTube Premium", href: "/premium" },
  { label: "YouTube Studio", href: "/studio" },
  { label: "YouTube Music", href: "/unavailable" },
  { label: "YouTube Kids", href: "/unavailable" },
];

const HELP: Entry[] = [
  { label: "Settings", href: "/account", icon: "settings" },
  { label: "Report history", href: "/reporthistory", icon: "flag" },
  { label: "Help", href: "/unavailable", icon: "help", onClick: openHelp },
  { label: "Send feedback", href: "/unavailable", icon: "feedback", onClick: openFeedback },
];

const FOOTER = [
  ["About", "Press", "Copyright", "Contact us", "Creators", "Advertise", "Developers"],
  ["Terms", "Privacy", "Policy & Safety", "How YouTube works", "Test new features"],
];

function useActive() {
  const pathname = usePathname();
  const list = useSearchParams().get("list");
  return (href: string) => {
    const [path, query] = href.split("?");
    if (query) return pathname === path && query === `list=${list}`;
    return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
  };
}

function Row({ entry, active }: { entry: Entry; active: boolean }) {
  if (entry.onClick) {
    return (
      <button onClick={entry.onClick} className="flex h-10 w-full items-center gap-6 rounded-[10px] px-3 hover:bg-chip-hover">
        <Icon name={entry.icon} />
        <span className="truncate">{entry.label}</span>
      </button>
    );
  }
  return (
    <Link href={entry.href} className={`flex h-10 items-center gap-6 rounded-[10px] px-3 hover:bg-chip-hover ${active ? "bg-chip font-medium" : ""}`}>
      <Icon name={active && entry.active ? entry.active : entry.icon} />
      <span className="truncate">{entry.label}</span>
    </Link>
  );
}

function Section({ children, title }: { children: React.ReactNode; title?: React.ReactNode }) {
  return (
    <section className="border-b border-divider px-3 py-3">
      {title && <h3 className="px-3 pt-1.5 pb-1 text-base leading-[22px] font-medium">{title}</h3>}
      {children}
    </section>
  );
}

const CLIPS: Entry = { label: "Your clips", href: "/feed/clips", icon: "clip" };

function Panel({ signedIn, subs, hasClips }: { signedIn: boolean; subs: Sub[]; hasClips: boolean }) {
  const isActive = useActive();
  const [more, setMore] = useState(false);
  const shown = more ? subs : subs.slice(0, 7);
  return (
    <nav aria-label="Guide" className="text-sm">
      <Section>
        {MAIN.map((e) => (
          <Row key={e.label} entry={e} active={isActive(e.href)} />
        ))}
      </Section>
      <Section>
        <Link
          href="/feed/you"
          className={`flex h-10 items-center gap-2 rounded-[10px] px-3 text-base font-medium hover:bg-chip-hover ${isActive("/feed/you") ? "bg-chip" : ""}`}
        >
          You <Icon name="chevronRight" size={16} />
        </Link>
        {(signedIn ? (hasClips ? [...YOU, CLIPS] : YOU) : YOU.slice(0, 1)).map((e) => (
          <Row key={e.label} entry={e} active={isActive(e.href)} />
        ))}
      </Section>
      {signedIn ? (
        subs.length > 0 && (
          <Section title="Subscriptions">
            {shown.map((s) => (
              <Link key={s.id} href={`/@${s.handle}`} className={`flex h-10 items-center gap-6 rounded-[10px] px-3 hover:bg-chip-hover ${isActive(`/@${s.handle}`) ? "bg-chip font-medium" : ""}`}>
                <Avatar src={s.avatar} name={s.name} size={24} />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                {s.fresh && <span className="size-1 shrink-0 rounded-full bg-[#3ea6ff]" aria-label="New content" />}
              </Link>
            ))}
            {subs.length > 7 && (
              <button onClick={() => setMore(!more)} className="flex h-10 w-full items-center gap-6 rounded-[10px] px-3 hover:bg-chip-hover">
                <Icon name={more ? "chevronUp" : "chevronDown"} />
                {more ? "Show fewer" : "Show more"}
              </button>
            )}
            {more && <Row entry={{ label: "All subscriptions", href: "/feed/channels", icon: "subscriptions" }} active={isActive("/feed/channels")} />}
          </Section>
        )
      ) : (
        <Section>
          <p className="px-3 py-1 text-sm leading-5">Sign in to like videos, comment, and subscribe.</p>
          <Link
            href="/signin"
            className="mx-3 mt-3 mb-1 inline-flex h-9 items-center gap-1.5 rounded-full border border-divider pr-[15px] pl-2 text-sm font-medium text-blue hover:border-transparent hover:bg-blue-hover"
          >
            <Icon name="account" />
            Sign in
          </Link>
        </Section>
      )}
      <Section title="Explore">
        {EXPLORE.map((e) => (
          <Row key={e.label} entry={e} active={isActive(e.href)} />
        ))}
      </Section>
      <Section title="More from YouTube">
        {MORE.map((e) => (
          <Link key={e.label} href={e.href} className="flex h-10 items-center gap-6 rounded-[10px] px-3 hover:bg-chip-hover">
            <PlayMark className="h-[17px] w-6" />
            <span className="truncate">{e.label}</span>
          </Link>
        ))}
      </Section>
      <Section>
        {HELP.map((e) => (
          <Row key={e.label} entry={e} active={e.href !== "/unavailable" && isActive(e.href)} />
        ))}
      </Section>
      <footer className="px-6 pt-4 pb-6 text-[13px] leading-[18px] font-medium text-muted">
        {FOOTER.map((line) => (
          <p key={line[0]} className="mb-3 flex flex-wrap gap-x-2">
            {line.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </p>
        ))}
        <p className="text-xs font-normal text-[#909090]">{COPYRIGHT}</p>
      </footer>
    </nav>
  );
}

function MiniGuide() {
  const isActive = useActive();
  const items: Entry[] = [...MAIN, { label: "You", href: "/feed/you", icon: "account", active: "youFilled" }];
  return (
    <nav aria-label="Mini guide" className="guide-mini-bar fixed top-14 bottom-0 left-0 z-[1900] w-[72px] flex-col items-center bg-bg px-1 pt-1">
      {items.map((e) => {
        const active = isActive(e.href);
        return (
          <Link key={e.label} href={e.href} className="flex h-[74px] w-16 flex-col items-center justify-center gap-1.5 rounded-[10px] hover:bg-chip-hover">
            <Icon name={active && e.active ? e.active : e.icon} />
            <span className="max-w-full truncate text-[10px] leading-[14px]">{e.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function GuideFrame({ signedIn, premium = false, subs, hasClips = false }: { signedIn: boolean; premium?: boolean; subs: Sub[]; hasClips?: boolean }) {
  const { drawerAt, setDrawer } = useShell();
  const pathname = usePathname();
  const noGuide = noGuidePage(pathname);
  const drawer = drawerAt === pathname;
  return (
    <>
      {!noGuide && (
        <>
          <aside className="guide-full fixed top-14 bottom-0 left-0 z-[1900] w-60 overflow-y-hidden bg-bg hover:overflow-y-auto [scrollbar-gutter:stable]">
            <Panel signedIn={signedIn} subs={subs} hasClips={hasClips} />
          </aside>
          <MiniGuide />
        </>
      )}
      {drawer && (
        <>
          <div className="fixed inset-0 z-[2050] bg-black/50" onClick={() => setDrawer(false)} />
          <aside className="fixed top-0 bottom-0 left-0 z-[2060] flex w-60 flex-col bg-bg">
            <div className="flex h-14 shrink-0 items-center px-4">
              <MastheadStartClient premium={premium} />
            </div>
            <div className="flex-1 overflow-y-auto">
              <Panel signedIn={signedIn} subs={subs} hasClips={hasClips} />
            </div>
          </aside>
        </>
      )}
    </>
  );
}
