import { Suspense } from "react";
import { unseenCount } from "@/lib/notifications";
import { signedInAccounts, viewer } from "@/lib/session";
import AccountMenu from "./AccountMenu";
import CreateMenu from "./CreateMenu";
import MobileSearch from "./MobileSearch";
import Notifications from "./Notifications";
import SearchBox from "./SearchBox";
import SignInLink from "./SignInLink";
import SkipNavigation from "./SkipNavigation";
import VoiceSearch from "./VoiceSearch";
import { MastheadStartClient } from "./MastheadStartClient";

const END = "flex h-10 items-center justify-end min-[420px]:gap-1 min-[500px]:gap-2 min-[1024px]:min-w-[225px]";

async function End() {
  const me = await viewer();
  if (!me) {
    return (
      <div className={END}>
        <MobileSearch />
        <AccountMenu me={null} />
        <SignInLink />
      </div>
    );
  }
  return (
    <div className={END}>
      <MobileSearch />
      <CreateMenu handle={me.channel?.handle ?? null} />
      <Notifications initial={await unseenCount(me.id)} />
      <AccountMenu
        me={{ name: me.channel?.name ?? me.name, avatar: me.channel?.avatar ?? null, handle: me.channel?.handle ?? null, studio: me.studio?.channel.handle ?? null, theme: me.theme }}
        accounts={await signedInAccounts()}
      />
    </div>
  );
}

async function Start() {
  return <MastheadStartClient premium={Boolean((await viewer())?.premium)} />;
}

export default function Masthead() {
  return (
    <header id="masthead" className="fixed inset-x-0 top-0 z-[2000] flex h-14 items-center justify-between gap-1 bg-bg px-2 text-text min-[500px]:gap-4 min-[500px]:px-4">
      <Suspense fallback={<MastheadStartClient />}>
        <Start />
      </Suspense>
      <SkipNavigation />
      <div className="hidden min-w-0 flex-[0_1_732px] items-center min-[657px]:flex min-[1024px]:pl-11">
        <Suspense fallback={<div className="ml-8 h-10 flex-1 rounded-full border border-input-border" />}>
          <SearchBox />
        </Suspense>
        <VoiceSearch />
      </div>
      <Suspense fallback={<div className={END} />}>
        <End />
      </Suspense>
    </header>
  );
}
