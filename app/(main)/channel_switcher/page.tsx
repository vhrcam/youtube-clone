import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import ChannelSwitcher from "@/components/settings/ChannelSwitcher";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { signedInAccounts, viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Channels" };

async function Channels() {
  const [me, accounts] = await Promise.all([viewer(), signedInAccounts()]);
  const account = accounts.find((a) => a.active);
  if (!me || !account) return <SignedOutPrompt icon="switchAccount" title="Your channels" text="Sign in to see and switch between your channels" next="/channel_switcher" />;
  return (
    <div className="mx-auto max-w-[1096px] px-6 pt-8 pb-16">
      <h1 className="text-[28px] leading-9">Your channels</h1>
      <p className="mt-1 text-sm text-muted">{account.email}</p>
      <ChannelSwitcher accountId={account.id} channels={account.channels} current={me.studio?.channel.id ?? null} />
    </div>
  );
}

export default function ChannelSwitcherPage() {
  return (
    <PageSuspense>
      <Channels />
    </PageSuspense>
  );
}
