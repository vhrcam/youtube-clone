import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import ManageStreams from "@/components/studio/live/ManageStreams";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { managedStreams, recentStreams } from "@/lib/liveroom";
import { membershipsOpen } from "@/lib/memberships";

export const metadata: Metadata = { title: "Manage streams" };

async function Manage() {
  const me = await access("view");
  if (!me) return <NoAccess />;
  const [streams, recent, members] = await Promise.all([managedStreams(me.channel.id), recentStreams(me.channel.id), membershipsOpen(me.channel.id)]);
  return <ManageStreams streams={streams} recent={recent} members={members} />;
}

export default function ManagePage() {
  return (
    <PageSuspense>
      <Manage />
    </PageSuspense>
  );
}
