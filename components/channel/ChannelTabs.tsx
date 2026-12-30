"use client";

import Link from "next/link";
import { redirect, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

const OPTIONAL = ["/videos", "/shorts", "/streams", "/podcasts", "/courses", "/playlists", "/posts", "/store", "/membership"];

export default function ChannelTabs({ tabs }: { tabs: { label: string; path: string }[] }) {
  const pathname = decodeURIComponent(usePathname());
  const router = useRouter();
  const base = `/${pathname.split("/")[1]}`;
  const tab = pathname.slice(base.length);
  if (OPTIONAL.includes(tab) && !tabs.some((t) => t.path === tab)) redirect(`${base}${tabs[0]?.path ?? ""}`);
  const query = useSearchParams().get("query") ?? "";
  const [searching, setSearching] = useState(pathname === `${base}/search`);
  const [value, setValue] = useState(query);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (link) nav.current!.scrollLeft = link.offsetLeft - (nav.current!.clientWidth - link.clientWidth) / 2;
  }, [pathname]);

  return (
    <div className="flex items-end">
      <nav ref={nav} className="no-scrollbar relative flex gap-6 overflow-x-auto">
        {tabs.map((t) => {
          const href = `${base}${t.path}`;
          const active = pathname === href || (t.path === "" && pathname === `${base}/featured`);
          return (
            <Link
              key={t.label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-12 min-w-12 shrink-0 items-center justify-center border-b-2 text-base font-medium ${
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
        className="ml-6 flex h-12 items-center"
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
