import { redirect } from "next/navigation";
import { Suspense } from "react";
import Unavailable from "@/components/Unavailable";
import { getChannel } from "@/lib/channels";

async function ChannelRedirect({ params }: { params: PageProps<"/channel/[id]">["params"] }) {
  const channel = await getChannel((await params).id);
  if (!channel) return <Unavailable />;
  redirect(`/@${channel.handle}`);
}

export default function ChannelById({ params }: PageProps<"/channel/[id]">) {
  return (
    <Suspense>
      <ChannelRedirect params={params} />
    </Suspense>
  );
}
