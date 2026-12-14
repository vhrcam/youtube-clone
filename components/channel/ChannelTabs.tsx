"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";

export default function ChannelTabs({ handle, tabs }: { handle: string; tabs: { label: string; path: string }[] }) {
  const pathname = decodeURIComponent(usePathname());
  const router = useRouter();
  const base = `/@${handle}`;
  const query = useSearchParams().get("query") ?? "";
  const [searching, setSearching] = useState(pathname === `${base}/search`);
  const [value, setValue] = useState(query);

  return (
    <div className="mt-2 flex items-end border-b border-divider">
      <nav className="no-scrollbar flex overflow-x-auto">
        {tabs.map((t) => {
          const href = `${base}${t.path}`;
          const active = pathname === href || (t.path === "" && pathname === `${base}/featured`);
          return (
            <Link
              key={t.label}
              href={href}
              className={`flex h-12 shrink-0 items-center border-b-2 px-3 text-base font-medium ${
                active ? "border-text text-text" : "border-transparent text-muted hover:border-muted"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) router.push(`${base}/search?query=${encodeURIComponent(value.trim())}`);
        }}
        className="ml-2 flex h-12 items-center"
      >
        <button type="button" aria-label="Search" onClick={() => setSearching(!searching)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="search" />
        </button>
        {searching && (
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Search"
            aria-label="Search channel"
            className="w-[220px] border-b border-text bg-transparent py-1 text-sm outline-none"
          />
        )}
      </form>
    </div>
  );
}
