import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import CopyText from "@/components/settings/CopyText";
import HideChannel from "@/components/settings/HideChannel";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { run } from "@/lib/db";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Advanced settings" };

async function Advanced() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage your channel" text="Sign in to see advanced settings" next="/account_advanced" />;
  const hidden = me.channel ? Boolean((await run("select hidden_at from channels where id = ?", [me.channel.id])).rows[0]?.hidden_at) : false;
  return (
    <SettingsShell active="advanced" title="Advanced settings" subtitle="Set up YouTube exactly how you want it">
      <Section title="Manage YouTube channel">
        {me.channel ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span className="w-40 shrink-0 max-sm:w-full">Channel ID</span>
              <CopyText text={me.channel.id} />
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span className="w-40 shrink-0 max-sm:w-full">Handle</span>
              <CopyText text={`@${me.channel.handle}`} />
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span className="w-40 shrink-0 max-sm:w-full">Default channel URL</span>
              <Link href={`/channel/${me.channel.id}`} className="min-w-0 break-all text-blue hover:underline">
                /channel/{me.channel.id}
              </Link>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">You don&apos;t have a channel yet.</p>
        )}
      </Section>
      {can(me.role, "own") && (
        <Section
          title={hidden ? "Restore channel" : "Hide channel"}
          text={hidden ? "Your channel is hidden. Only you can see your channel name, handle and profile picture." : "Hide your channel, videos, playlists and posts from search and other users. You can restore it at any time."}
        >
          <HideChannel hidden={hidden} />
        </Section>
      )}
      {can(me.role, "own") && (
        <Section title="Delete channel" text="Deleting your channel removes your videos, comments, messages, playlists and history. It won't close your Google Account.">
          <Link href="/remove_content" className="text-sm text-blue hover:underline">
            Delete channel
          </Link>
        </Section>
      )}
    </SettingsShell>
  );
}

export default function AdvancedSettings() {
  return (
    <PageSuspense>
      <Advanced />
    </PageSuspense>
  );
}
