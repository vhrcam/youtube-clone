"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useId, useState, useSyncExternalStore } from "react";
import Avatar from "@/components/Avatar";
import { filledIcon, Icon, type IconName } from "@/components/icons";
import { BrandMark, type Brand } from "@/components/Logo";
import { useEscape } from "@/components/useEscape";
import { COPYRIGHT } from "@/lib/brand";
import { destination } from "@/lib/destinations";
import { MastheadStartClient } from "./MastheadStartClient";
import { noGuidePage, useShell } from "./ShellProvider";

type Sub = { id: string; handle: string; name: string; avatar: string | null; fresh: boolean };
type Page = { label: string; href: string; icon: IconName };
type Entry = Page | { label: string; href: string; brand: Brand };

const HOME: Page = { label: "Home", href: "/", icon: "home" };
const SHORTS: Page = { label: "Shorts", href: "/shorts", icon: "shorts" };
const SUBSCRIPTIONS: Page = { label: "Subscriptions", href: "/feed/subscriptions", icon: "subscriptions" };
const YOU: Page = { label: "You", href: "/feed/you", icon: "account" };

const LIBRARY: Page[] = [
  { label: "History", href: "/feed/history", icon: "history" },
  { label: "Playlists", href: "/feed/playlists", icon: "playlists" },
  { label: "Your videos", href: "/studio/content", icon: "yourVideos" },
  { label: "Watch later", href: "/playlist?list=WL", icon: "watchLater" },
  { label: "Liked videos", href: "/playlist?list=LL", icon: "liked" },
  { label: "Downloads", href: "/feed/downloads", icon: "download" },
];
const CLIPS: Page = { label: "Your clips", href: "/feed/clips", icon: "clip" };

const MORE: Entry[] = [
  { label: "YouTube Premium", href: "/premium", brand: "premium" },
  { label: "YouTube TV", href: "https://tv.youtube.com/", brand: "tv" },
  { label: "YouTube Music", href: "https://music.youtube.com/", brand: "music" },
  { label: "YouTube Kids", href: "https://www.youtubekids.com/", brand: "kids" },
  { label: "YouTube Labs", href: "https://www.youtube.com/labs", brand: "labs" },
  { label: "Movies & TV", href: destination("movies").path, icon: "movies" },
  { label: "Music", href: destination("music").path, icon: "music" },
  { label: "Live", href: destination("live").path, icon: "live" },
  { label: "Charts", href: "/feed/charts", icon: "charts" },
  { label: "Gaming", href: destination("gaming").path, icon: "gaming" },
  { label: "Podcasts", href: destination("podcasts").path, icon: "podcasts" },
  { label: "Playables", href: "/playables", icon: "playables" },
  { label: "Memberships", href: "/paid_memberships", icon: "memberships" },
];

const ABOUT = [
  ["About", "https://www.youtube.com/about/"],
  ["Press", "https://www.youtube.com/about/press/"],
  ["Copyright", "https://www.youtube.com/about/copyright/"],
  ["Contact us", "https://www.youtube.com/t/contact_us/"],
  ["Creators", "https://www.youtube.com/creators/"],
  ["Advertise", "https://www.youtube.com/ads/"],
  ["Developers", "https://developers.google.com/youtube"],
  ["Policy & Safety", "https://www.youtube.com/about/policies/"],
  ["How YouTube works", "https://www.youtube.com/howyoutubeworks/"],
  ["Test new features", "https://www.youtube.com/new"],
  ["NFL Sunday Ticket", "https://tv.youtube.com/learn/nflsundayticket/"],
];

const OPEN = "guide-open";
const listeners = new Set<() => void>();
const storedGroups = () => localStorage.getItem(OPEN) ?? "subscriptions you";
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

function setGroup(name: string, open: boolean) {
  const groups = new Set(storedGroups().split(" "));
  if (open) groups.add(name);
  else groups.delete(name);
  localStorage.setItem(OPEN, [...groups].join(" "));
  listeners.forEach((fn) => fn());
}

const useGroup = (name: string) =>
  useSyncExternalStore(subscribe, storedGroups, () => "subscriptions you")
    .split(" ")
    .includes(name);

function useActive() {
  const pathname = usePathname();
  const list = useSearchParams().get("list");
  return (href: string) => {
    const [path, query] = href.split("?");
    if (query) return pathname === path && query === `list=${list}`;
    return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
  };
}

const ROW = "flex h-10 w-full items-center gap-6 rounded-full px-3 hover:bg-chip";
const ACTIVE = "bg-chip font-medium ring-1 ring-black/5 ring-inset dark:ring-white/5";

function Row({ entry, className = "" }: { entry: Entry; className?: string }) {
  const active = useActive()(entry.href);
  return (
    <Link href={entry.href} target={entry.href.startsWith("https:") ? "_blank" : undefined} className={`${ROW} ${active ? ACTIVE : ""} ${className}`}>
      {"brand" in entry ? <BrandMark name={entry.brand} /> : <Icon name={active ? filledIcon(entry.icon) : entry.icon} className="shrink-0" />}
      <span className="truncate">{entry.label}</span>
    </Link>
  );
}

function Group({ name, entry, children }: { name: string; entry?: Entry; children: React.ReactNode }) {
  const open = useGroup(name);
  const chevron = <Icon name={open ? "chevronUp" : "chevronDown"} />;
  const toggle = () => setGroup(name, !open);
  return (
    <>
      {entry ? (
        <div className="relative">
          <Row entry={entry} className="pr-12" />
          <button aria-label={`${open ? "Hide" : "Show"} ${entry.label}`} aria-expanded={open} onClick={toggle} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-full">
            {chevron}
          </button>
        </div>
      ) : (
        <button aria-expanded={open} onClick={toggle} className={ROW}>
          <Icon name="moreHorizontal" />
          <span className="flex-1 text-left">More</span>
          {chevron}
        </button>
      )}
      {open && (
        <div className="relative space-y-0.5 pl-[17px]">
          <span className="absolute top-0 bottom-5 left-[15px] w-[7px] rounded-bl-[6px_12px] border-b border-l border-outline" />
          {children}
        </div>
      )}
    </>
  );
}

function Channels({ subs }: { subs: Sub[] }) {
  const isActive = useActive();
  const [all, setAll] = useState(false);
  return (
    <>
      {(all ? subs : subs.slice(0, 7)).map((s) => (
        <Link key={s.id} href={`/@${s.handle}`} className={`${ROW} ${isActive(`/@${s.handle}`) ? ACTIVE : ""}`}>
          <Avatar src={s.avatar} name={s.name} size={24} />
          <span translate="no" className="min-w-0 flex-1 truncate">{s.name}</span>
          {s.fresh && <span className="size-1 shrink-0 rounded-full bg-[#3ea6ff]" aria-label="New content" />}
        </Link>
      ))}
      {all && <Row entry={{ label: "All subscriptions", href: "/feed/channels", icon: "subscriptions" }} />}
      {subs.length > 7 && (
        <button onClick={() => setAll(!all)} className={ROW}>
          <Icon name={all ? "chevronUp" : "chevronDown"} />
          {all ? "Show fewer" : "Show more"}
        </button>
      )}
    </>
  );
}

function Footer() {
  const id = useId();
  return (
    <footer className="flex h-[52px] shrink-0 items-center gap-2 px-6 font-medium text-muted">
      <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
        Terms
      </a>
      <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
        Privacy
      </a>
      <button popoverTarget={id} style={{ anchorName: `--${id}` }}>
        More
      </button>
      <div
        id={id}
        popover="auto"
        style={{ positionAnchor: `--${id}`, bottom: "calc(anchor(top) + 8px)", left: "anchor(left)" }}
        className="inset-auto m-0 max-h-[calc(100vh-72px)] w-64 overflow-y-auto rounded-xl bg-menu py-2 font-normal text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:shadow-none"
      >
        {ABOUT.map(([label, href]) => (
          <a key={label} href={href} target="_blank" rel="noreferrer" className="flex h-10 items-center px-4 hover:bg-hover">
            {label}
          </a>
        ))}
        <p className="px-3 py-2.5 leading-5 text-muted">{COPYRIGHT}</p>
      </div>
    </footer>
  );
}

function Panel({ signedIn, subs, hasClips }: { signedIn: boolean; subs: Sub[]; hasClips: boolean }) {
  return (
    <div className="flex h-full flex-col text-sm">
      <nav aria-label="Guide" className="min-h-0 flex-1 overflow-y-auto py-3 pl-3 [scrollbar-width:none] hover:[scrollbar-width:thin]">
        <div className="w-[204px] space-y-0.5">
          <Row entry={HOME} />
          <Row entry={SHORTS} />
          {subs.length ? (
            <Group name="subscriptions" entry={SUBSCRIPTIONS}>
              <Channels subs={subs} />
            </Group>
          ) : (
            <Row entry={SUBSCRIPTIONS} />
          )}
          {signedIn && (
            <Group name="you" entry={YOU}>
              {(hasClips ? [...LIBRARY, CLIPS] : LIBRARY).map((e) => (
                <Row key={e.label} entry={e} />
              ))}
            </Group>
          )}
          <Group name="more">
            {MORE.map((e) => (
              <Row key={e.label} entry={e} />
            ))}
          </Group>
        </div>
      </nav>
      <Footer />
    </div>
  );
}

function MiniGuide({ signedIn }: { signedIn: boolean }) {
  const { toggleGuide } = useShell();
  const isActive = useActive();
  const pill = "flex h-10 items-center justify-center rounded-full hover:bg-chip";
  return (
    <nav aria-label="Mini guide" className="guide-mini-bar fixed top-14 bottom-0 left-0 z-[1900] w-[72px] flex-col gap-0.5 bg-bg p-3">
      {[HOME, SHORTS, SUBSCRIPTIONS, ...(signedIn ? [YOU] : [])].map(({ label, href, icon }) => (
        <Link key={label} href={href} aria-label={label} title={label} className={`${pill} ${isActive(href) ? ACTIVE : ""}`}>
          <Icon name={isActive(href) ? filledIcon(icon) : icon} />
        </Link>
      ))}
      <button
        aria-label="More"
        title="More"
        onClick={() => {
          setGroup("more", true);
          toggleGuide();
        }}
        className={pill}
      >
        <Icon name="moreHorizontal" />
      </button>
    </nav>
  );
}

export default function GuideFrame({ signedIn, premium = false, subs, hasClips = false }: { signedIn: boolean; premium?: boolean; subs: Sub[]; hasClips?: boolean }) {
  const { drawerAt, setDrawer } = useShell();
  const pathname = usePathname();
  const drawer = drawerAt === pathname;
  useEscape(() => setDrawer(false), drawer);
  return (
    <>
      {!noGuidePage(pathname) && (
        <>
          <aside className="guide-full fixed top-14 bottom-0 left-0 z-[1900] w-60 bg-bg">
            <Panel signedIn={signedIn} subs={subs} hasClips={hasClips} />
          </aside>
          <MiniGuide signedIn={signedIn} />
        </>
      )}
      {drawer && (
        <>
          <div className="fixed inset-0 z-[2050] bg-black/50" onClick={() => setDrawer(false)} />
          <aside className="fixed top-0 bottom-0 left-0 z-[2060] flex w-60 flex-col bg-bg">
            <div className="flex h-14 shrink-0 items-center px-4">
              <MastheadStartClient premium={premium} />
            </div>
            <div className="min-h-0 flex-1">
              <Panel signedIn={signedIn} subs={subs} hasClips={hasClips} />
            </div>
          </aside>
        </>
      )}
    </>
  );
}
