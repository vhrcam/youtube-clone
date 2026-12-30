"use client";

import { Suspense, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import SearchBox from "./SearchBox";
import { useSlash } from "./useSlash";

export default function MobileSearch() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useSlash(() => button.current?.checkVisibility() && setOpen(true));
  return (
    <>
      <button ref={button} aria-label="Search" onClick={() => setOpen(true)} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover min-[657px]:hidden">
        <Icon name="search" />
      </button>
      {open && (
        <div className="fixed inset-x-0 top-0 z-[2100] flex h-14 items-center gap-2 bg-bg px-2 min-[657px]:hidden" onSubmit={() => setOpen(false)}>
          <button aria-label="Back" onClick={() => setOpen(false)} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="back" />
          </button>
          <Suspense>
            <SearchBox autoFocus />
          </Suspense>
        </div>
      )}
    </>
  );
}
