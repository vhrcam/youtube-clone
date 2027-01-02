import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ChannelHeader from "@/components/channel/ChannelHeader";
import ChannelTabs from "@/components/channel/ChannelTabs";
import PageSuspense from "@/components/PageSuspense";
import { destinationByChannel } from "@/lib/destinations";
import { joinState } from "@/lib/memberships";
import { viewer } from "@/lib/session";
import { channelTags } from "@/lib/share";
import { subscription } from "@/lib/subscriptions";
import { channelFromParam, channelTabs, COLUMN } from "../data";

export async function generateMetadata({ params }: LayoutProps<"/[handle]">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return channel ? channelTags(channel) : { title: "This page isn't available" };
}

async function Header({ params }: { params: LayoutProps<"/[handle]">["params"] }) {
  const { handle } = await params;
  const channel = await channelFromParam(handle);
  if (!channel) return null;
  const topic = destinationByChannel(channel.id);
  if (topic) redirect(topic.path);
  const me = await viewer();
  const own = me?.channel?.id === channel.id;
  const [join, tabs] = await Promise.all([own ? null : joinState(channel.id, me?.id), channelTabs(channel, own)]);
  return (
    <>
      <div className={COLUMN}>
        <ChannelHeader channel={channel} own={own} notify={await subscription(me?.id, channel.id)} signedIn={Boolean(me)} join={join} />
      </div>
      <div className="border-b border-outline">
        <div className={COLUMN}>
          <ChannelTabs tabs={tabs} />
        </div>
      </div>
    </>
  );
}

function HeaderSkeleton() {
  return (
    <div className={COLUMN}>
      <div className="aspect-[6.2/1] rounded-2xl bg-skeleton" />
      <div className="mt-4 flex items-center gap-4">
        <div className="size-20 shrink-0 rounded-full bg-skeleton sm:size-40" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="h-9 w-72 max-w-full rounded bg-skeleton" />
          <div className="h-5 w-96 max-w-full rounded bg-skeleton" />
        </div>
      </div>
    </div>
  );
}

export default function ChannelLayout({ children, params }: LayoutProps<"/[handle]">) {
  return (
    <div className="pb-10">
      <PageSuspense fallback={<HeaderSkeleton />}>
        <Header params={params} />
      </PageSuspense>
      <div className={COLUMN}>{children}</div>
    </div>
  );
}
