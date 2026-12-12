"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";

export default function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("search_query") ?? "");
  const [focused, setFocused] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    (document.activeElement as HTMLElement | null)?.blur();
    router.push(`/results?search_query=${encodeURIComponent(q).replace(/%20/g, "+")}`);
  };

  return (
    <form role="search" onSubmit={submit} className="flex h-10 min-w-0 flex-1 items-center">
      <div
        className={`flex h-10 min-w-0 flex-1 items-center rounded-l-full border bg-input pr-1 ${
          focused ? "border-[#1c62b9] pl-4 shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]" : "ml-8 border-input-border pl-4 shadow-[inset_0_1px_2px_#eee] dark:shadow-none"
        }`}
      >
        {focused && <Icon name="search" size={20} className="mr-3 shrink-0" />}
        <input
          name="search_query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Search"
          autoComplete="off"
          aria-label="Search"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
        />
        {query && (
          <button type="button" aria-label="Clear search query" onClick={() => setQuery("")} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        )}
      </div>
      <button
        aria-label="Search"
        title="Search"
        className="flex h-10 w-16 shrink-0 items-center justify-center rounded-r-full border border-l-0 border-input-border bg-search-btn hover:bg-chip-hover"
      >
        <Icon name="search" />
      </button>
    </form>
  );
}
