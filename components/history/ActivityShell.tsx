"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { GoogleLogo } from "@/components/Logo";
import { ACTIVITY, GOOGLE } from "@/lib/brand";
import { muted, round } from "./activity";

const NAV: { label: string; href: string; icon: IconName }[] = [
  { label: "Web & App Activity", href: "https://support.google.com/websearch/answer/54068", icon: "search" },
  { label: "YouTube History", href: "/myactivity/product/youtube", icon: "history" },
  { label: "Other activity", href: "/myactivity/more-activity", icon: "dashboard" },
];

function Brand() {
  return (
    <Link href="/myactivity/product/youtube" aria-label={`${GOOGLE} ${ACTIVITY}`} className="flex h-12 items-center gap-1 px-1">
      <GoogleLogo className="h-6 w-[74px]" />
      <span className={`pl-1 text-[22px] leading-7 ${muted}`}>{ACTIVITY}</span>
    </Link>
  );
}

function Drawer({ onClose }: { onClose: () => void }) {
  const path = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 bg-black/40" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <nav aria-label="Main menu" className="flex h-full w-[min(300px,85vw)] flex-col rounded-r-2xl bg-white py-2 shadow-xl dark:bg-[#1e1f20]">
        <div className="flex h-12 items-center gap-1 px-2">
          <button aria-label="Close menu" onClick={onClose} className={`${round} size-12`}>
            <Icon name="menu" />
          </button>
          <Brand />
        </div>
        <div className="mt-4 flex flex-col pr-3">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              target={item.href.startsWith("/") ? undefined : "_blank"}
              onClick={onClose}
              className={`flex h-14 items-center gap-4 rounded-r-full pl-6 text-sm font-medium ${
                path === item.href || (path === "/myactivity/page" && item.href === "/myactivity/more-activity") ? "bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff]" : "hover:bg-[#444746]/[.08] dark:hover:bg-[#c4c7c5]/[.08]"
              }`}
            >
              <Icon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default function ActivityShell({ account, children }: { account: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-white text-[#1f1f1f] dark:bg-[#131314] dark:text-[#e3e3e3]">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-1 bg-white px-2 dark:bg-[#131314]">
        <button aria-label="Main menu" onClick={() => setOpen(true)} className={`${round} size-12`}>
          <Icon name="menu" />
        </button>
        <Brand />
        <div className="ml-auto flex items-center pr-2">{account}</div>
      </header>
      {open && <Drawer onClose={() => setOpen(false)} />}
      <main className="px-4 pb-16">{children}</main>
    </div>
  );
}
