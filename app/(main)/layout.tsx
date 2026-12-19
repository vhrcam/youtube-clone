import { Suspense } from "react";
import CreateChannelHost from "@/components/channel/CreateChannel";
import PlayerHost from "@/components/player/PlayerHost";
import FeedbackPanel from "@/components/shell/FeedbackPanel";
import Guide from "@/components/shell/Guide";
import Masthead from "@/components/shell/Masthead";
import ReportDialog from "@/components/shell/ReportDialog";
import ProductDialog from "@/components/shopping/ProductDialog";
import ShortcutsDialog from "@/components/shell/ShortcutsDialog";
import { Content, ShellProvider } from "@/components/shell/ShellProvider";
import { Toaster } from "@/components/Toast";
import WatchDialogs from "@/components/watch/WatchDialogs";
import { viewer } from "@/lib/session";

async function Report() {
  return <ReportDialog signedIn={Boolean(await viewer())} />;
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
      <ShortcutsDialog />
      <Suspense>
        <Report />
      </Suspense>
      <ProductDialog />
      <FeedbackPanel />
      <Toaster />
    </ShellProvider>
  );
}
