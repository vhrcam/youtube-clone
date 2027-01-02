"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { filledIcon, Icon, type IconName } from "@/components/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { openStudioSettings } from "./SettingsDialog";

export type NavItem = { label: string; href: string; icon: IconName };

export function NavHead({
  back,
  href,
  image,
  square = false,
  name,
  title,
  children,
}: {
  back: [label: string, href: string];
  href: string;
  image: string | null;
  square?: boolean;
  name: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <Link href={back[1]} className="mx-5 flex h-12 shrink-0 items-center gap-6 px-3 font-medium mini:mx-3">
        <Icon name="back" className="shrink-0" />
        <span className="mini:sr-only">{back[0]}</span>
      </Link>
      <div className="px-6 pt-1 pb-5 mini:hidden">
        <a href={href} target="_blank" rel="noreferrer" title="View on YouTube" className={`relative block overflow-hidden rounded-lg bg-skeleton ${square ? "mx-auto size-32" : "aspect-video w-52"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && <img src={image} alt="" className="size-full object-cover" />}
          {children}
        </a>
        <p className="mt-[15px] px-2 text-xs font-medium">{name}</p>
        <p className="mt-1 truncate px-2 text-xs text-muted" title={title}>
          {title}
        </p>
      </div>
    </>
  );
}

const row = "mx-5 flex h-10 shrink-0 items-center gap-6 rounded-lg px-3 text-left text-sm whitespace-nowrap mini:mx-3";
const label = "mini:sr-only";

export default function NavFrame({ items, active, children }: { items: NavItem[]; active: (href: string) => boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  useEffect(() => {
    const toggle = () => setOpenAt((at) => (at === location.pathname ? null : location.pathname));
    window.addEventListener("studio:nav", toggle);
    return () => window.removeEventListener("studio:nav", toggle);
  }, []);
  return (
    <>
      {open && <div className="fixed inset-0 top-16 z-20 bg-scrim lg:hidden" onClick={() => setOpenAt(null)} />}
      <nav className={`fixed top-16 bottom-0 left-0 z-30 w-[255px] flex-col overflow-y-auto bg-studio-bg pb-6 lg:flex mini:w-18 ${open ? "flex" : "hidden"}`}>
        {children}
        <div className="flex-1">
          {items.map((item) => {
            const on = active(item.href);
            return (
              <Link key={item.label} href={item.href} title={item.label} aria-current={on ? "page" : undefined} className={`${row} ${on ? "bg-chip font-medium" : "hover:bg-hover"}`}>
                <Icon name={on ? filledIcon(item.icon) : item.icon} className="shrink-0" />
                <span className={label}>{item.label}</span>
              </Link>
            );
          })}
        </div>
        <button onClick={openStudioSettings} title="Settings" className={`${row} mt-6 hover:bg-hover`}>
          <Icon name="settings" className="shrink-0" />
          <span className={label}>Settings</span>
        </button>
        <button onClick={openFeedback} title="Send feedback" className={`${row} hover:bg-hover`}>
          <Icon name="feedback" className="shrink-0" />
          <span className={label}>Send feedback</span>
        </button>
      </nav>
    </>
  );
}
