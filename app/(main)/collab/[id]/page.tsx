import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Invitation from "@/components/channel/Invitation";
import { Icon } from "@/components/icons";
import { getInvite } from "@/lib/collabs";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Collaboration invitation", robots: { index: false } };

function Notice({ title, text, action }: { title: string; text: string; action?: { label: string; href: string } }) {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-center px-6 pt-24 text-center">
      <Icon name="community" size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl leading-8">{title}</h1>
      <p className="mt-2 text-sm leading-5 text-muted">{text}</p>
      {action && (
        <Link href={action.href} className="mt-6 flex h-10 items-center rounded-full bg-cta px-5 text-sm font-medium text-cta-text hover:opacity-90">
          {action.label}
        </Link>
      )}
    </div>
  );
}

async function Page({ params }: { params: PageProps<"/collab/[id]">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, viewer(), requestTime()]);
  const invite = await getInvite(id, now);
  const next = `next=${encodeURIComponent(`/collab/${id}`)}`;
  if (!invite) return <Notice title="This invitation isn't available" text="It may have been removed. Ask the channel that invited you for a new link." />;
  const { channel, owner } = invite;
  if (!me) return <Notice title="Sign in to see this invitation" text={`Use the account for @${channel.handle}.`} action={{ label: "Sign in", href: `/signin?${next}` }} />;
  if (me.channel?.id === owner.id) {
    return <Notice title={`This link is for ${channel.name}`} text={invite.state === "active" ? "They already accepted your invitation." : `Send it to them to open while signed in to @${channel.handle}.`} />;
  }
  if (me.channel?.id !== channel.id) {
    return <Notice title="This invitation is for another channel" text={`Sign in to @${channel.handle} to accept it.`} action={{ label: "Use another account", href: `/signin?add=1&${next}` }} />;
  }
  if (invite.state === "expired") return <Notice title="This invitation has expired" text={`Ask ${owner.name} to send you a new link.`} />;
  return <Invitation invite={invite} />;
}

export default function CollabPage({ params }: PageProps<"/collab/[id]">) {
  return (
    <Suspense>
      <Page params={params} />
    </Suspense>
  );
}
