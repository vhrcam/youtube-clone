import type { Metadata } from "next";
import Invitation from "@/components/channel/Invitation";
import InviteNotice from "@/components/channel/InviteNotice";
import PageSuspense from "@/components/PageSuspense";
import { getInvite } from "@/lib/collabs";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Collaboration invitation", robots: { index: false } };

async function Page({ params }: { params: PageProps<"/collab/[id]">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, viewer(), requestTime()]);
  const invite = await getInvite(id, now);
  const next = `next=${encodeURIComponent(`/collab/${id}`)}`;
  if (!invite) return <InviteNotice title="This invitation isn't available" text="It may have been removed. Ask the channel that invited you for a new link." />;
  const { channel, owner } = invite;
  if (!me) return <InviteNotice title="Sign in to see this invitation" text={`Use the account for @${channel.handle}.`} action={{ label: "Sign in", href: `/signin?${next}` }} />;
  if (me.channel?.id === owner.id) {
    return <InviteNotice title={`This link is for ${channel.name}`} text={invite.state === "active" ? "They already accepted your invitation." : `Send it to them to open while signed in to @${channel.handle}.`} />;
  }
  if (me.channel?.id !== channel.id) {
    return <InviteNotice title="This invitation is for another channel" text={`Sign in to @${channel.handle} to accept it.`} action={{ label: "Use another account", href: `/signin?add=1&${next}` }} />;
  }
  if (invite.state === "expired") return <InviteNotice title="This invitation has expired" text={`Ask ${owner.name} to send you a new link.`} />;
  return <Invitation invite={invite} />;
}

export default function CollabPage({ params }: PageProps<"/collab/[id]">) {
  return (
    <PageSuspense>
      <Page params={params} />
    </PageSuspense>
  );
}
