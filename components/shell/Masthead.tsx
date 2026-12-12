import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { viewer } from "@/lib/session";
import AccountMenu from "./AccountMenu";
import CreateMenu from "./CreateMenu";
import SearchBox from "./SearchBox";
import { MastheadStartClient } from "./MastheadStartClient";

async function End() {
  const me = await viewer();
  if (!me) {
    return (
      <div className="flex items-center gap-2">
        <AccountMenu me={null} />
        <Link
          href="/signin"
          className="flex h-9 items-center gap-1.5 rounded-full border border-divider pr-[15px] pl-2 text-sm font-medium text-blue hover:border-transparent hover:bg-blue-hover"
        >
          <Icon name="account" />
          Sign in
        </Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <CreateMenu />
      <Link href="/unavailable" aria-label="Notifications" className="flex size-10 items-center justify-center rounded-full hover:bg-hover active:bg-press">
        <Icon name="bell" />
      </Link>
      <AccountMenu
        me={{ name: me.channel?.name ?? me.name, avatar: me.channel?.avatar ?? null, handle: me.channel?.handle ?? null, theme: me.theme }}
      />
    </div>
  );
}

export default function Masthead() {
  return (
    <header id="masthead" className="fixed inset-x-0 top-0 z-[2000] flex h-14 items-center justify-between gap-4 bg-bg px-4 text-text">
      <MastheadStartClient />
      <div className="hidden min-w-0 flex-[0_1_732px] items-center sm:flex">
        <Suspense fallback={<div className="ml-8 h-10 flex-1 rounded-full border border-input-border" />}>
          <SearchBox />
        </Suspense>
        <Link
          href="/unavailable"
          aria-label="Search with your voice"
          className="ml-3 flex size-10 shrink-0 items-center justify-center rounded-full bg-chip hover:bg-chip-hover"
        >
          <Icon name="mic" />
        </Link>
      </div>
      <Suspense fallback={<div className="h-10 w-[120px]" />}>
        <End />
      </Suspense>
    </header>
  );
}
