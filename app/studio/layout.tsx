import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CreateChannelHost from "@/components/channel/CreateChannel";
import CheckoutHost from "@/components/purchase/Checkout";
import FeedbackPanel from "@/components/shell/FeedbackPanel";
import HelpPanel from "@/components/shell/HelpPanel";
import ReportDialog from "@/components/shell/ReportDialog";
import AccessProvider from "@/components/studio/Access";
import SettingsDialog from "@/components/studio/SettingsDialog";
import StudioHeader from "@/components/studio/StudioHeader";
import StudioNav from "@/components/studio/StudioNav";
import UploadDialog from "@/components/studio/UploadDialog";
import { Toaster } from "@/components/Toast";
import { access } from "@/lib/access";
import { standing } from "@/lib/features";
import { signedInAccounts, viewer } from "@/lib/session";
import { runsAds } from "@/lib/partner";
import { videoLevels } from "@/lib/studio";

export const metadata: Metadata = { title: { default: "Channel dashboard - YouTube Studio", template: "%s - YouTube Studio" } };

const header = <div className="fixed inset-x-0 top-0 h-16 bg-studio-bg" />;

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
  const [levels, ads] = await Promise.all([videoLevels(me.channel.id), runsAds(me.channel.id)]);
  return <UploadDialog levels={levels} partner={ads} />;
}

async function Checkout() {
  return <CheckoutHost email={(await viewer())?.email ?? null} />;
}

async function Studio({ children }: { children: React.ReactNode }) {
  const studio = (await viewer())?.studio;
  return (
    <AccessProvider role={studio?.role ?? null} level={studio ? (await standing(studio.channel.id)).level : "standard"}>
      <Suspense fallback={header}>
        <Chrome />
      </Suspense>
      <main className="min-h-screen pt-16 lg:pl-[255px] mini:pl-18">{children}</main>
      <Suspense>
        <Upload />
      </Suspense>
      <SettingsDialog />
      <ReportDialog signedIn />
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
