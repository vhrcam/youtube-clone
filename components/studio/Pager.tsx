"use client";

import { useId, useState } from "react";
import { Icon, type IconName } from "@/components/icons";

const SIZES = [10, 30, 50];

export default function usePages<T>(items: T[]) {
  const id = `rows${useId().replace(/\W/g, "")}`;
  const [size, setSize] = useState(30);
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(items.length / size) - 1);
  const at = Math.min(page, last);
  const from = at * size;
  const button = (icon: IconName, label: string, to: number) => (
    <button type="button" aria-label={label} title={label} disabled={to < 0 || to > last || to === at} onClick={() => setPage(to)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover disabled:text-muted/40 disabled:hover:bg-transparent">
      <Icon name={icon} />
    </button>
  );
  const pager = (
    <div className="flex min-h-14 flex-wrap items-center justify-end gap-x-6 text-xs whitespace-nowrap max-sm:gap-x-3">
      <span className="flex items-center gap-2 text-muted">
        Rows per page:
        <button type="button" popoverTarget={id} aria-label="Rows per page" style={{ anchorName: `--${id}` }} className="flex h-8 items-center gap-1 rounded-lg pr-1 pl-2 text-text hover:bg-hover">
          {size}
          <Icon name="chevronDown" size={20} />
        </button>
        <span
          id={id}
          popover="auto"
          role="menu"
          onClick={(e) => e.currentTarget.hidePopover()}
          style={{ positionAnchor: `--${id}`, positionArea: "top span-right", positionTryFallbacks: "flip-block" }}
          className="m-0 my-1 rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
        >
          {SIZES.map((n) => (
            <button
              key={n}
              type="button"
              role="menuitem"
              onClick={() => {
                setSize(n);
                setPage(Math.floor(from / n));
              }}
              className={`block h-10 w-20 px-4 text-left text-sm hover:bg-hover ${n === size ? "bg-chip" : ""}`}
            >
              {n}
            </button>
          ))}
        </span>
      </span>
      <span>{`${items.length ? from + 1 : 0}–${Math.min(items.length, from + size)} of ${items.length.toLocaleString("en-US")}`}</span>
      <span className="flex">
        {button("firstPage", "First page", 0)}
        {button("chevronLeft", "Previous page", at - 1)}
        {button("chevronRight", "Next page", at + 1)}
        {button("lastPage", "Last page", last)}
      </span>
    </div>
  );
  return { shown: items.slice(from, from + size), pager };
}
