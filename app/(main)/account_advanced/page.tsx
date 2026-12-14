import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CopyText from "@/components/settings/CopyText";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Advanced settings" };

async function Advanced() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage your channel" text="Sign in to see advanced settings" next="/account_advanced" />;
  return (
    <SettingsShell active="advanced" title="Advanced settings" subtitle="Set up YouTube exactly how you want it">
      <Section title="Manage YouTube channel">
        {me.channel ? (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-6">
              <span className="w-40 shrink-0">Channel ID</span>
              <CopyText text={me.channel.id} />
            </div>
            <div className="flex items-center gap-6">
              <span className="w-40 shrink-0">Handle</span>
              <CopyText text={`@${me.channel.handle}`} />
            </div>
            <div className="flex items-center gap-6">
              <span className="w-40 shrink-0">Default channel URL</span>
              <Link href={`/channel/${me.channel.id}`} className="text-blue hover:underline">
                /channel/{me.channel.id}
              </Link>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">You don&apos;t have a channel yet.</p>
        )}
      </Section>
      <Section title="Delete channel" text="Deleting your channel removes your videos, comments, messages, playlists and history.">
        <Link href="/unavailable" className="text-sm text-blue hover:underline">
          Delete channel
        </Link>
      </Section>
    </SettingsShell>
  );
}

export default function AdvancedSettings() {
  return (
    <Suspense>
      <Advanced />
    </Suspense>
  );
}
