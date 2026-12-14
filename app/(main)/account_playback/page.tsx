import type { Metadata } from "next";
import { Suspense } from "react";
import SettingControl from "@/components/settings/SettingControl";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Playback settings" };

async function Playback() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage playback" text="Sign in to change how videos play" next="/account_playback" />;
  const s = await getSettings(me.id);
  return (
    <SettingsShell active="playback" title="Playback and performance" subtitle="Manage your viewing experience">
      <Section title="Captions" text="Choose how captions show up when a video has them">
        <SettingControl kind="checkbox" name="captions_always" initial={s.captions_always} label="Always show captions" />
        <SettingControl kind="checkbox" name="captions_auto" initial={s.captions_auto} label="Include auto-generated captions (when available)" />
      </Section>
      <Section title="In-line playback" text="Choose whether videos play as you browse">
        <SettingControl kind="checkbox" name="inline_playback" initial={s.inline_playback} label="Play videos on hover" text="Videos on Home and in search start playing muted while you hover over them" />
      </Section>
    </SettingsShell>
  );
}

export default function PlaybackSettings() {
  return (
    <Suspense>
      <Playback />
    </Suspense>
  );
}
