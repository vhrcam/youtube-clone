import LiveLock from "@/components/studio/live/LiveLock";
import LiveNav from "@/components/studio/live/LiveNav";

export default function LiveLayout({ children }: LayoutProps<"/studio/live">) {
  return (
    <>
      <LiveNav />
      <LiveLock>{children}</LiveLock>
    </>
  );
}
