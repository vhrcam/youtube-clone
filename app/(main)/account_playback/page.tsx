import type { Metadata } from "next";
import { Suspense } from "react";
import PreferredLanguages from "@/components/settings/PreferredLanguages";
import SettingControl, { BrowserSetting } from "@/components/settings/SettingControl";
import SettingsShell, { Row, Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { preferredLanguages } from "@/lib/translations";

export const metadata: Metadata = { title: "Playback settings" };

async function Playback() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="settings" title="Manage playback" text="Sign in to change how videos play" next="/account_playback" />;
  const [settings, languages] = await Promise.all([getSettings(me.id), preferredLanguages()]);
  return (
    <SettingsShell active="playback" title="Playback and performance" subtitle="Control your video viewing experience">
      <Section title="Language" text="Language settings apply to your account">
        <Row label="Preferred languages">
          <PreferredLanguages key={languages.join()} saved={languages} />
        </Row>
      </Section>
      <Section title="Playback" text="Playback settings apply to this browser only">
        <div className="space-y-6 pt-[18px]">
          <Row label="Info cards">
            <BrowserSetting kind="checkbox" name="player-cards" initial label="Show in-video info cards" />
          </Row>
          <Row label="Subtitles and Closed Captions">
            <BrowserSetting kind="checkbox" name="player-captions-always" initial={false} label="Always show captions" />
            <BrowserSetting kind="checkbox" name="player-captions-auto" initial={false} label="Include auto-generated captions (when available)" />
          </Row>
          <Row label="Browsing">
            <SettingControl name="inline_playback" initial={settings.inline_playback} label="Video previews" text="Video previews will play when you hover over thumbnails" />
          </Row>
        </div>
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
