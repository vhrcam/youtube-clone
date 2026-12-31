"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { recordSearch, removeSearch } from "@/lib/actions/search";
import { useSlash } from "./useSlash";

type Suggestion = { text: string; history: boolean };

export default function SearchBox({ autoFocus = false, onSearch }: { autoFocus?: boolean; onSearch?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("search_query") ?? "");
  const [typed, setTyped] = useState(query);
  const [focused, setFocused] = useState(false);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [version, setVersion] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useSlash(() => input.current?.focus());

  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(typed)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((list: Suggestion[]) => {
          setItems(list);
          setActive(-1);
        })
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed, focused, version]);

  const go = (q: string) => {
    const text = q.trim();
    if (!text) return;
    setQuery(text);
    setFocused(false);
    (document.activeElement as HTMLElement | null)?.blur();
    recordSearch(text);
    onSearch?.();
    router.push(`/results?search_query=${encodeURIComponent(text).replace(/%20/g, "+")}`);
  };

  const move = (dir: number) => {
    if (!items.length) return;
    const next = active + dir < -1 ? items.length - 1 : active + dir >= items.length ? -1 : active + dir;
    setActive(next);
    setQuery(next === -1 ? typed : items[next].text);
  };

  const open = focused && items.length > 0;
  const lower = typed.trim().toLowerCase();

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(query);
      }}
      className="relative flex h-10 min-w-0 flex-1 items-center"
    >
      <div
        className={`flex h-10 min-w-0 flex-1 items-center rounded-l-full border bg-input pr-1 ${
          focused ? "border-[#1c62b9] pl-4 shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]" : "ml-8 border-input-border pl-4 shadow-[inset_0_1px_2px_#eee] dark:shadow-none"
        }`}
      >
        {focused && <Icon name="search" size={20} className="mr-3 shrink-0" />}
        <input
          ref={input}
          name="search_query"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setTyped(e.target.value);
          }}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            } else if (e.key === "Escape") setItems([]);
          }}
          placeholder="Search"
          autoComplete="off"
          aria-label="Search"
          aria-expanded={open}
          aria-controls="search-suggestions"
          role="combobox"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search query"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("");
              setTyped("");
              input.current?.focus();
            }}
            className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover"
          >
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
      {open && (
        <div
          id="search-suggestions"
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-11 right-16 left-0 z-[2100] rounded-xl bg-menu py-4 shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
        >
          {items.map((s, i) => {
            const rest = s.text.toLowerCase().startsWith(lower) ? s.text.slice(lower.length) : s.text;
            const head = s.text.slice(0, s.text.length - rest.length);
            return (
              <div
                key={s.text}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(s.text)}
                className={`flex h-8 cursor-default items-center gap-4 pr-6 pl-4 ${i === active ? "bg-hover" : ""}`}
              >
                <Icon name={s.history ? "history" : "search"} size={20} className="shrink-0" />
                <span className={`min-w-0 flex-1 truncate text-base ${s.history ? "text-[#5c1193] dark:text-[#c58af9]" : ""}`}>
                  {head}
                  <b className="font-medium">{rest}</b>
                </span>
                {s.history && (
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await removeSearch(s.text);
                      setVersion((v) => v + 1);
                    }}
                    className="shrink-0 text-[13px] text-blue hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            );
          })}
          <p className="mt-2 pr-5 text-right text-[13px] text-muted italic">Report search predictions</p>
        </div>
      )}
    </form>
  );
}
