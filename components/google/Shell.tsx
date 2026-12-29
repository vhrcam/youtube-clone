"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { GoogleLogo } from "@/components/Logo";
import { outside } from "./cards";
import { Symbol, type SymbolName } from "./icons";
import SearchAccount from "./SearchAccount";

const HOME = "/myaccount";
const BLUE = "bg-[#7fcfff] text-[#004a77]";
const PINK = "bg-[#ffaee4] text-[#6e004e]";
const ORANGE = "bg-[#ffb683] text-[#753403]";

const NAV: [SymbolName, string, string, string][] = [
  ["home", "Home", HOME, "bg-[#a8c7fa] text-[#0842a0]"],
  ["badge", "Personal info", `${HOME}/personal-info`, "bg-[#6dd58c] text-[#0f5223]"],
  ["lock", "Security & sign-in", `${HOME}/security`, BLUE],
  ["key", "Password Manager", "https://passwords.google.com/", BLUE],
  ["devices", "Your devices", `${HOME}/device-activity`, BLUE],
  ["toggle", "Data & privacy", `${HOME}/data-and-privacy`, "bg-[#d7baff] text-[#4a2380]"],
  ["group", "People & sharing", `${HOME}/people-and-sharing`, PINK],
  ["family", "Family Group", `${HOME}/family`, PINK],
  ["wallet", "Wallet & subscriptions", `${HOME}/payments-and-subscriptions`, ORANGE],
  ["one", "Google One storage", "https://one.google.com/storage", ORANGE],
];

const PARENT: Record<string, string> = { name: "personal-info", birthday: "personal-info", gender: "personal-info", language: "personal-info", phone: "security", password: "security", "recovery-email": "security", blocklist: "people-and-sharing" };

const FOOTER = [
  ["Privacy", "https://policies.google.com/privacy"],
  ["Terms", "https://policies.google.com/terms"],
  ["Help", "https://support.google.com/accounts"],
  ["About", "https://www.google.com/account/about/"],
];

export default function Shell({ account, children }: { account: ReactNode; children: ReactNode }) {
  const path = usePathname();
  const page = path.slice(HOME.length + 1);
  const active = PARENT[page] ? `${HOME}/${PARENT[page]}` : path;
  return (
    <div className="flex min-h-screen flex-col bg-[#f0f4f9] text-[#1f1f1f] dark:bg-[#131314] dark:text-[#e3e3e3]">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-9 bg-[#f0f4f9] pr-2 pl-5 max-[900px]:gap-4 dark:bg-[#131314]">
        <Link href={HOME} aria-label="Google Account" className="flex shrink-0 items-center gap-1.5">
          <GoogleLogo className="h-6 w-[74px] translate-y-[3px] [&_path]:fill-[#1f1f1f] dark:[&_path]:fill-white" />
          <span className="translate-y-px text-[22px] leading-6 max-[600px]:hidden">Account</span>
        </Link>
        <div className="w-full max-w-[720px] min-w-0">{page && <SearchAccount />}</div>
        <div className="ml-auto shrink-0">{account}</div>
      </header>
      <div className="flex flex-1 max-[900px]:flex-col">
        <div className="sticky top-16 flex h-[calc(100vh-64px)] w-[280px] shrink-0 flex-col overflow-y-auto pt-6 pl-5 max-[900px]:static max-[900px]:h-auto max-[900px]:w-full max-[900px]:pt-2">
          <nav aria-label="Google Account" className="flex flex-col items-start max-[900px]:flex-row max-[900px]:overflow-x-auto">
            {NAV.map(([icon, label, href, tone]) => (
              <Link
                key={label}
                href={href}
                {...outside(href)}
                aria-current={active === href ? "page" : undefined}
                className={`flex h-14 shrink-0 items-center gap-2 rounded-full p-2 pr-4 text-sm leading-5 font-medium ${active === href ? "bg-white dark:bg-[#1e1f20]" : "hover:bg-white/60 dark:hover:bg-[#1e1f20]/60"}`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${tone}`}>
                  <Symbol name={icon} />
                </span>
                <span className="max-w-[164px]">{label}</span>
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex gap-5 py-6 pl-2.5 text-xs text-[#444746] max-[900px]:hidden dark:text-[#c4c7c5]">
            {FOOTER.map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" className="hover:underline">
                {label}
              </a>
            ))}
          </div>
        </div>
        <main className="flex flex-1 flex-col px-4 pb-6">
          <div className="mx-auto flex w-full max-w-[608px] flex-1 flex-col">{children}</div>
        </main>
      </div>
    </div>
  );
}
