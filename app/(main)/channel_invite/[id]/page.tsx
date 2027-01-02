import type { Metadata } from "next";
import ChannelInvitation from "@/components/channel/ChannelInvitation";
import InviteNotice from "@/components/channel/InviteNotice";
import PageSuspense from "@/components/PageSuspense";
import { channelInvite, memberRole } from "@/lib/members";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel invitation", robots: { index: false } };

async function Page({ params }: { params: PageProps<"/channel_invite/[id]">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, viewer(), requestTime()]);
  const invite = await channelInvite(id, now);
  const next = `next=${encodeURIComponent(`/channel_invite/${id}`)}`;
  if (!invite) return <InviteNotice title="This invitation isn't available" text="It may have been removed. Ask the person who invited you for a new one." />;
  if (!me) return <InviteNotice title="Sign in to see this invitation" text="Use the email address that was invited." action={{ label: "Sign in", href: `/signin?${next}` }} />;
  const { channel } = invite;
  if (invite.accepted && (await memberRole(channel.id, me.id))) {
    return <InviteNotice title={`You already have access to ${channel.name}`} text="Pick the channel under Switch account in your account menu to manage it." />;
  }
  if (invite.accepted || invite.email !== me.email) {
    return <InviteNotice title="This invitation is for another account" text="Sign in with the email address that was invited." action={{ label: "Use another account", href: `/signin?add=1&${next}` }} />;
  }
  if (invite.expired) return <InviteNotice title="This invitation has expired" text={`Invitations last 30 days. Ask ${channel.name} to send you a new one.`} />;
  return <ChannelInvitation invite={{ id, role: invite.role, channel }} />;
}

export default function ChannelInvitePage({ params }: PageProps<"/channel_invite/[id]">) {
  return (
    <PageSuspense>
      <Page params={params} />
    </PageSuspense>
  );
}
