import { Suspense } from "react";
import AdCenter from "@/components/ads/AdCenter";
import CollaboratorsDialog from "@/components/channel/Collaborators";
import CreateChannelHost from "@/components/channel/CreateChannel";
import JoinDialogHost from "@/components/channel/JoinDialog";
import PlayerHost from "@/components/player/PlayerHost";
import CheckoutHost from "@/components/purchase/Checkout";
import FeedbackPanel from "@/components/shell/FeedbackPanel";
import HelpPanel from "@/components/shell/HelpPanel";
import Guide from "@/components/shell/Guide";
import Masthead from "@/components/shell/Masthead";
import ReportDialog from "@/components/shell/ReportDialog";
import ProductDialog from "@/components/shopping/ProductDialog";
import ShortcutsDialog from "@/components/shell/ShortcutsDialog";
import { Content, ShellProvider } from "@/components/shell/ShellProvider";
import { Toaster } from "@/components/Toast";
import Impressions from "@/components/video/Impressions";
import WatchDialogs from "@/components/watch/WatchDialogs";
import { viewer } from "@/lib/session";

async function Report() {
  return <ReportDialog signedIn={Boolean(await viewer())} />;
}

async function Checkout() {
  return <CheckoutHost email={(await viewer())?.email ?? null} />;
}

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <ShellProvider>
      <Masthead />
      <Suspense>
        <Guide />
      </Suspense>
      <Content>{children}</Content>
      <PlayerHost />
      <WatchDialogs />
      <CreateChannelHost />
      <JoinDialogHost />
      <CollaboratorsDialog />
      <ShortcutsDialog />
      <Suspense>
        <Report />
      </Suspense>
      <Suspense>
        <Checkout />
      </Suspense>
      <ProductDialog />
      <AdCenter />
      <FeedbackPanel />
      <HelpPanel />
      <Impressions />
      <Toaster />
    </ShellProvider>
  );
}
