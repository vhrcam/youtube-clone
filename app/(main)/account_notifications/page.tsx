import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import SettingControl from "@/components/settings/SettingControl";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Notification settings" };

async function Notifications() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="bell" title="Manage your notifications" text="Sign in to choose when and how you're notified" next="/account_notifications" />;
  const s = await getSettings(me.id);
  return (
    <SettingsShell active="notifications" title="Notifications" subtitle="Choose when and how to be notified">
      <Section title="General" text="Manage your mobile and desktop notifications">
        <SettingControl name="notify_subscriptions" initial={s.notify_subscriptions} label="Subscriptions" text="Notify me about activity from the channels I'm subscribed to" />
        <SettingControl name="notify_members" initial={s.notify_members} label="Members only" text="Notify me about members-only content from the channels I'm a member of" />
        <SettingControl name="notify_recommended" initial={s.notify_recommended} label="Recommended videos" text="Notify me of videos I might like based on what I watch" />
        <SettingControl name="notify_channel_activity" initial={s.notify_channel_activity} label="Activity on my channel" text="Notify me about comments and other activity on my channel or videos" />
        <SettingControl name="notify_comment_activity" initial={s.notify_comment_activity} label="Activity on my comments" text="Notify me about activity on my comments on other channels or videos" />
        <SettingControl name="notify_replies" initial={s.notify_replies} label="Replies to my comments" text="Notify me about replies to my comments" />
        <SettingControl name="notify_mentions" initial={s.notify_mentions} label="Mentions" text="Notify me when others mention my channel" />
      </Section>
    </SettingsShell>
  );
}

export default function NotificationSettings() {
  return (
    <PageSuspense>
      <Notifications />
    </PageSuspense>
  );
}
