import PlayerHost from "@/components/player/PlayerHost";
import Masthead from "@/components/shell/Masthead";
import { Toaster } from "@/components/Toast";
import WatchDialogs from "@/components/watch/WatchDialogs";

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Masthead />
      <div id="content" className="pt-14">
        {children}
      </div>
      <PlayerHost />
      <WatchDialogs />
      <Toaster />
    </>
  );
}
