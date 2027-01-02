import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import SettingControl from "@/components/settings/SettingControl";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Privacy settings" };

async function Privacy() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="lock" title="Manage your privacy" text="Sign in to choose what others can see" next="/account_privacy" />;
  const s = await getSettings(me.id);
  return (
    <SettingsShell active="privacy" title="Privacy" subtitle="Manage what you share on YouTube">
      <Section title="Playlists and subscriptions" text="Choose who can see your saved playlists and subscriptions">
        <SettingControl kind="checkbox" name="private_playlists" initial={s.private_playlists} label="Keep all my saved playlists private" />
        <SettingControl kind="checkbox" name="private_subscriptions" initial={s.private_subscriptions} label="Keep all my subscriptions private" />
      </Section>
      <Section title="Mentions" text="Choose whether others can mention your channel">
        <SettingControl name="allow_mentions" initial={s.allow_mentions} label="Allow users to mention me" />
      </Section>
      <Section title="History" text="Manage your watch and search history">
        <Link href="/feed/history" className="text-sm text-blue hover:underline">
          Manage all history
        </Link>
      </Section>
    </SettingsShell>
  );
}

export default function PrivacySettings() {
  return (
    <PageSuspense>
      <Privacy />
    </PageSuspense>
  );
}
