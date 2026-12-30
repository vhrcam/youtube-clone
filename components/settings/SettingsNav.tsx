"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export default function SettingsNav({ items, active }: { items: readonly (readonly [key: string, href: string, label: string])[]; active: string }) {
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (link) nav.current!.scrollLeft = link.offsetLeft - (nav.current!.clientWidth - link.clientWidth) / 2;
  }, [active]);

  return (
    <nav ref={nav} aria-label="Settings" className="no-scrollbar relative flex overflow-x-auto px-3 pt-2 md:block md:w-[240px] md:shrink-0 md:pt-[5px]">
      <h2 className="mb-[17px] px-3 text-xl leading-7 font-medium max-md:hidden">Settings</h2>
      {items.map(([key, href, label]) => (
        <Link
          key={key}
          href={href}
          aria-current={key === active ? "page" : undefined}
          className={`block h-10 shrink-0 truncate rounded-[10px] px-3 text-sm leading-10 ${key === active ? "bg-chip-hover font-bold" : "hover:bg-hover"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
