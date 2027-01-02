import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import DownloadQuality from "@/components/settings/DownloadQuality";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import DeleteAllDownloads from "@/components/watch/DeleteAllDownloads";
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
      {me.premium && (
        <Section title="Delete all downloads" text="Remove every video you've downloaded on this browser">
          <div className="-ml-4">
            <DeleteAllDownloads user={me.id} />
          </div>
        </Section>
      )}
    </SettingsShell>
  );
}

export default function DownloadSettings() {
  return (
    <PageSuspense>
      <Downloads />
    </PageSuspense>
  );
}
