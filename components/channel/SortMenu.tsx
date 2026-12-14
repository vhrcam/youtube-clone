"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";

export default function SortMenu({ options, active, param = "sort" }: { options: Record<string, string>; active: string; param?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative inline-block">
      <button onClick={() => setOpen(!open)} className="flex h-9 items-center gap-1.5 rounded-lg bg-chip pr-2 pl-3 text-sm font-medium hover:bg-chip-hover">
        {options[active]}
        <Icon name="chevronDown" size={20} />
      </button>
      {open && (
        <MenuPanel className="top-10 left-0 w-max min-w-[180px]">
          {Object.entries(options).map(([value, label]) => (
            <MenuItem
              key={value}
              onClick={() => {
                close();
                const url = new URL(location.href);
                url.searchParams.set(param, value);
                router.replace(url.pathname + url.search, { scroll: false });
              }}
            >
              <span className={value === active ? "font-medium" : ""}>{label}</span>
            </MenuItem>
          ))}
        </MenuPanel>
      )}
    </div>
  );
}
