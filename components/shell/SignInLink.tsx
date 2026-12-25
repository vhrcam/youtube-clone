"use client";

import { Icon } from "@/components/icons";

export default function SignInLink({ next }: { next?: string }) {
  return (
    <a
      href={next ? `/signin?next=${encodeURIComponent(next)}` : "/signin"}
      onClick={(e) => {
        if (!next) e.currentTarget.href = `/signin?next=${encodeURIComponent(location.pathname + location.search)}`;
      }}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-divider pr-[15px] pl-2 text-sm font-medium whitespace-nowrap text-blue hover:border-transparent hover:bg-blue-hover"
    >
      <Icon name="account" />
      Sign in
    </a>
  );
}
