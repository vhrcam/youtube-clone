import { redirect } from "next/navigation";
import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import Unavailable from "@/components/Unavailable";
import { getChannel } from "@/lib/channels";
import { destinationByChannel } from "@/lib/destinations";

async function ChannelRedirect({ params, searchParams }: { params: PageProps<"/channel/[id]">["params"]; searchParams: PageProps<"/channel/[id]">["searchParams"] }) {
  const { id } = await params;
  const d = destinationByChannel(id);
  if (d) {
    const { tab, shelf } = await searchParams;
    return <ExploreView d={d} tab={typeof tab === "string" ? tab : null} shelf={typeof shelf === "string" ? shelf : null} />;
  }
  const channel = await getChannel(id);
  if (!channel) return <Unavailable />;
  redirect(`/@${channel.handle}`);
}

export default function ChannelById({ params, searchParams }: PageProps<"/channel/[id]">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ChannelRedirect params={params} searchParams={searchParams} />
    </Suspense>
  );
}
