import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CreateChannelHost from "@/components/channel/CreateChannel";
import CheckoutHost from "@/components/purchase/Checkout";
import FeedbackPanel from "@/components/shell/FeedbackPanel";
import HelpPanel from "@/components/shell/HelpPanel";
import AccessProvider from "@/components/studio/Access";
import SettingsDialog from "@/components/studio/SettingsDialog";
import StudioHeader from "@/components/studio/StudioHeader";
import StudioNav from "@/components/studio/StudioNav";
import UploadDialog from "@/components/studio/UploadDialog";
import { Toaster } from "@/components/Toast";
import { access } from "@/lib/access";
import { membershipsOpen } from "@/lib/memberships";
import { signedInAccounts, viewer } from "@/lib/session";
import { isPartner } from "@/lib/studio";

export const metadata: Metadata = { title: { default: "Channel dashboard - YouTube Studio", template: "%s - YouTube Studio" } };

const header = <div className="fixed inset-x-0 top-0 h-16 border-b border-studio-border bg-studio-card" />;

async function Chrome() {
  const me = await viewer();
  if (!me) redirect("/signin?next=/studio");
  const channel = me.studio?.channel;
  const handle = channel?.handle ?? null;
  return (
    <>
      <StudioHeader me={{ name: channel?.name ?? me.name, avatar: channel?.avatar ?? null, handle, studio: handle, theme: me.theme }} accounts={await signedInAccounts()} />
      {channel && <StudioNav channel={channel} />}
    </>
  );
}

async function Upload() {
  const me = await access("edit");
  if (!me) return null;
  const [members, partner] = await Promise.all([membershipsOpen(me.channel.id), isPartner(me.channel.id)]);
  return <UploadDialog members={members} partner={partner} />;
}

async function Checkout() {
  return <CheckoutHost email={(await viewer())?.email ?? null} />;
}

async function Studio({ children }: { children: React.ReactNode }) {
  return (
    <AccessProvider role={(await viewer())?.studio?.role ?? null}>
      <Suspense fallback={header}>
        <Chrome />
      </Suspense>
      <main className="min-h-screen pt-16 lg:pl-[255px]">{children}</main>
      <Suspense>
        <Upload />
      </Suspense>
      <SettingsDialog />
    </AccessProvider>
  );
}

export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return (
    <div className="min-h-screen bg-studio-bg text-text">
      <Suspense fallback={header}>
        <Studio>{children}</Studio>
      </Suspense>
      <Suspense>
        <Checkout />
      </Suspense>
      <CreateChannelHost />
      <FeedbackPanel />
      <HelpPanel />
      <Toaster />
    </div>
  );
}
