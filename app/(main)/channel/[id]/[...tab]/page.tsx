import { redirect } from "next/navigation";
import { Suspense } from "react";
import Unavailable from "@/components/Unavailable";
import { getChannel } from "@/lib/channels";

async function ChannelTabRedirect({ params }: { params: PageProps<"/channel/[id]/[...tab]">["params"] }) {
  const { id, tab } = await params;
  const channel = await getChannel(id);
  if (!channel) return <Unavailable />;
  redirect(`/@${channel.handle}/${tab.join("/")}`);
}

export default function ChannelTab({ params }: PageProps<"/channel/[id]/[...tab]">) {
  return (
    <Suspense>
      <ChannelTabRedirect params={params} />
    </Suspense>
  );
}
