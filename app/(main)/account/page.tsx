import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import PageSuspense from "@/components/PageSuspense";
import CreateChannelButton from "@/components/settings/CreateChannelButton";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { PREMIUM_PLANS } from "@/lib/premium";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Account settings" };

const link = "text-sm text-blue hover:underline";

async function Account() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage your settings" text="Sign in to change your YouTube settings" next="/account" />;
  return (
    <SettingsShell active="account" title="Account" subtitle="Choose how you appear and what you see on YouTube">
      <p className="mb-6 text-sm">
        Signed in as <span className="font-medium">{me.email}</span>
      </p>
      <Section title="Your YouTube channel" text="This is your public presence on YouTube. You need a channel to upload your own videos, comment on videos, or create playlists.">
        {me.channel ? (
          <div className="flex items-start gap-6">
            <span className="w-40 shrink-0 text-sm">Your channel</span>
            <div className="space-y-2">
              <Link translate="no" href={`/@${me.channel.handle}`} className="flex items-center gap-3 text-sm">
                <Avatar src={me.channel.avatar} name={me.channel.name} size={32} />
                {me.channel.name}
              </Link>
              <Link href="/studio?settings=features" className={`${link} block`}>
                Channel status and features
              </Link>
              <Link href="/studio/customization" className={`${link} block`}>
                Edit your channel
              </Link>
              <Link href="/channel_switcher" className={`${link} block`}>
                Add or manage your channel(s)
              </Link>
              <Link href="/account_advanced" className={`${link} block`}>
                View advanced settings
              </Link>
            </div>
          </div>
        ) : (
          <CreateChannelButton />
        )}
      </Section>
      <Section title="Your account" text="You sign in to YouTube with your Google Account">
        <div className="space-y-4 text-sm">
          <div className="flex gap-6">
            <span className="w-40 shrink-0">Google Account</span>
            <Link href="/myaccount" className={link}>
              View or change your Google Account settings
            </Link>
          </div>
          <div className="flex gap-6">
            <span className="w-40 shrink-0">Membership</span>
            <span>
              {me.premiumPlan ? `YouTube ${PREMIUM_PLANS[me.premiumPlan].name}` : "No membership"} |{" "}
              <Link href={me.premiumPlan ? "/paid_memberships" : "/premium"} className={link}>
                {me.premiumPlan ? "Manage membership" : "Get YouTube Premium"}
              </Link>
            </span>
          </div>
        </div>
      </Section>
    </SettingsShell>
  );
}

export default function AccountPage() {
  return (
    <PageSuspense>
      <Account />
    </PageSuspense>
  );
}
