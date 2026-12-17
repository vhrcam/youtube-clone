import type { Metadata } from "next";
import { Suspense } from "react";
import DownloadQuality from "@/components/settings/DownloadQuality";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";
import { DOWNLOAD_QUALITIES, downloadQuality } from "@/lib/settings";

export const metadata: Metadata = { title: "Download settings" };

async function Downloads() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage your download settings" text="Sign in to choose your download quality" next="/account_downloads" />;
  const quality = await downloadQuality(me.id);
  return (
    <SettingsShell active="downloads" title="Downloads" subtitle="Manage download settings">
      <Section title="Download quality" text="Choose the quality of the videos you download">
        <DownloadQuality initial={quality} options={[...DOWNLOAD_QUALITIES]} />
      </Section>
    </SettingsShell>
  );
}

export default function DownloadSettings() {
  return (
    <Suspense>
      <Downloads />
    </Suspense>
  );
}
