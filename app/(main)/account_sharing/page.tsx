import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Connected apps" };

async function Apps() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage your connected apps" text="Sign in to see the apps connected to your account" next="/account_sharing" />;
  return (
    <SettingsShell active="apps" title="Connected apps" subtitle="Manage the apps and services connected to your YouTube account">
      <Section title="Connected apps" text="Apps you connect can see some of your YouTube activity, like your playlists and subscriptions">
        <p className="text-sm">You haven&apos;t connected any apps to your YouTube account.</p>
      </Section>
    </SettingsShell>
  );
}

export default function ConnectedApps() {
  return (
    <PageSuspense>
      <Apps />
    </PageSuspense>
  );
}
