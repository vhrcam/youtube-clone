"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDismiss } from "@/components/Menu";
import { Symbol, type SymbolName } from "./icons";

const PLACES: [SymbolName, string, string, string][] = [
  ["person", "Personal info", "personal-info", "profile picture name details"],
  ["badge", "Name", "name", "first last nickname"],
  ["cake", "Birthday", "birthday", "age date"],
  ["gender", "Gender", "gender", "personal info"],
  ["phone", "Phone", "phone", "recovery phone number mobile contact"],
  ["mail", "Recovery email", "recovery-email", "contact address"],
  ["password", "Password", "password", "change my password"],
  ["lock", "Security & sign-in", "security", "activity alerts how you sign in"],
  ["devices", "Your devices", "device-activity", "sessions sign out computers phones"],
  ["toggle", "Data & privacy", "data-and-privacy", "history settings personalized ads my ad center"],
  ["history", "YouTube History", "data-and-privacy", "watch search history my activity"],
  ["download", "Download your data", "data-and-privacy", "takeout export copy"],
  ["remove", "Delete a Google service", "data-and-privacy", "remove youtube content channel"],
  ["group", "People & sharing", "people-and-sharing", "contacts what others see"],
  ["block", "Blocked", "blocklist", "block unblock people users"],
  ["family", "Family Group", "family", "members invite household premium plan"],
  ["wallet", "Wallet & subscriptions", "payments-and-subscriptions", "purchases memberships premium payments"],
];

export default function SearchAccount({ large = false }: { large?: boolean }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const box = useDismiss<HTMLFormElement>(open, () => setOpen(false));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? PLACES.filter(([, label, , more]) => words.every((w) => `${label} ${more}`.toLowerCase().includes(w))).slice(0, 6) : [];
  const showing = open && words.length > 0;

  const done = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <form
      ref={box}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!found[0]) return;
        router.push(`/myaccount/${found[0][2]}`);
        done();
      }}
      className={`relative flex h-12 w-full items-center rounded-3xl ${showing ? "rounded-b-none" : ""} ${large || showing ? "bg-white dark:bg-[#1e1f20]" : "bg-[#e9eef6] dark:bg-[#282a2c]"}`}
    >
      <Symbol name="search" className={`size-6 ${large ? "ml-3 mr-3.5" : "ml-4 mr-[18px]"}`} />
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search Google Account"
        aria-label="Search Google Account"
        className="h-full min-w-0 flex-1 bg-transparent pr-6 text-base outline-none placeholder:text-[#444746] dark:placeholder:text-[#c4c7c5]"
      />
      {showing && (
        <ul className="absolute inset-x-0 top-full z-40 rounded-b-3xl border-t border-[#c4c7c5] bg-white py-2 shadow-[0_4px_8px_3px_rgba(0,0,0,.15)] dark:border-[#444746] dark:bg-[#1e1f20]">
          {found.map(([icon, label, path]) => (
            <li key={label}>
              <Link href={`/myaccount/${path}`} onClick={done} className="flex h-12 items-center gap-4 px-4 text-sm hover:bg-[#444746]/[.08] dark:hover:bg-[#c4c7c5]/[.08]">
                <Symbol name={icon} />
                {label}
              </Link>
            </li>
          ))}
          {!found.length && <li className="px-4 py-3 text-sm">No results found</li>}
        </ul>
      )}
    </form>
  );
}
