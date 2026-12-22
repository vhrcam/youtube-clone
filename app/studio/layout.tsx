import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CreateChannelHost from "@/components/channel/CreateChannel";
import CheckoutHost from "@/components/purchase/Checkout";
import FeedbackPanel from "@/components/shell/FeedbackPanel";
import HelpPanel from "@/components/shell/HelpPanel";
import StudioHeader from "@/components/studio/StudioHeader";
import SettingsDialog from "@/components/studio/SettingsDialog";
import StudioNav from "@/components/studio/StudioNav";
import UploadDialog from "@/components/studio/UploadDialog";
import { Toaster } from "@/components/Toast";
import { membershipsOpen } from "@/lib/memberships";
import { signedInAccounts, viewer } from "@/lib/session";
import { isPartner } from "@/lib/studio";

export const metadata: Metadata = { title: { default: "Channel dashboard - YouTube Studio", template: "%s - YouTube Studio" } };

async function Chrome() {
  const me = await viewer();
  if (!me) redirect("/signin?next=/studio");
  return (
    <>
      <StudioHeader
        me={{ name: me.channel?.name ?? me.name, avatar: me.channel?.avatar ?? null, handle: me.channel?.handle ?? null, theme: me.theme }}
        accounts={await signedInAccounts()}
      />
      {me.channel && <StudioNav channel={me.channel} />}
    </>
  );
}

async function Upload() {
  const me = await viewer();
  if (!me?.channel) return <UploadDialog />;
  const [members, partner] = await Promise.all([membershipsOpen(me.channel.id), isPartner(me.channel.id)]);
  return <UploadDialog members={members} partner={partner} />;
}

async function Checkout() {
  return <CheckoutHost email={(await viewer())?.email ?? null} />;
}

export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return (
    <div className="min-h-screen bg-studio-bg text-text">
      <Suspense fallback={<div className="fixed inset-x-0 top-0 h-16 border-b border-studio-border bg-studio-card" />}>
        <Chrome />
      </Suspense>
      <main className="min-h-screen pt-16 lg:pl-[255px]">{children}</main>
      <Suspense>
        <Upload />
      </Suspense>
      <Suspense>
        <Checkout />
      </Suspense>
      <CreateChannelHost />
      <SettingsDialog />
      <FeedbackPanel />
      <HelpPanel />
      <Toaster />
    </div>
  );
}
