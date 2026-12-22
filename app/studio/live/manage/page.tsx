import type { Metadata } from "next";
import { Suspense } from "react";
import ManageStreams from "@/components/studio/live/ManageStreams";
import NoChannel from "@/components/studio/NoChannel";
import { managedStreams, recentStreams } from "@/lib/liveroom";
import { membershipsOpen } from "@/lib/memberships";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Manage streams" };

async function Manage() {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  const [streams, recent, members] = await Promise.all([managedStreams(me.channel.id), recentStreams(me.channel.id), membershipsOpen(me.channel.id)]);
  return <ManageStreams streams={streams} recent={recent} members={members} />;
}

export default function ManagePage() {
  return (
    <Suspense>
      <Manage />
    </Suspense>
  );
}
