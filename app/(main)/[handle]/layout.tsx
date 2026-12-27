import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ChannelHeader from "@/components/channel/ChannelHeader";
import ChannelTabs from "@/components/channel/ChannelTabs";
import { channelCounts } from "@/lib/channels";
import { destinationByChannel } from "@/lib/destinations";
import { joinState, membershipsOpen } from "@/lib/memberships";
import { viewer } from "@/lib/session";
import { channelTags } from "@/lib/share";
import { subscription } from "@/lib/subscriptions";
import { channelFromParam } from "./data";

const COLUMN = "mx-auto w-full max-[791px]:px-4 min-[792px]:w-[min(1284px,round(down,100%-48px,214px))]";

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
  const [me, counts] = await Promise.all([viewer(), channelCounts(channel.id)]);
  const own = me?.channel?.id === channel.id;
  const [join, open] = await Promise.all([own ? null : joinState(channel.id, me?.id), membershipsOpen(channel.id)]);
  const tabs = [
    { label: "Home", path: "" },
    ...(counts.videos ? [{ label: "Videos", path: "/videos" }] : []),
    ...(counts.shorts ? [{ label: "Shorts", path: "/shorts" }] : []),
    ...(counts.live ? [{ label: "Live", path: "/streams" }] : []),
    ...(counts.podcasts ? [{ label: "Podcasts", path: "/podcasts" }] : []),
    ...(counts.courses ? [{ label: "Courses", path: "/courses" }] : []),
    ...(counts.playlists ? [{ label: "Playlists", path: "/playlists" }] : []),
    ...(counts.posts || own ? [{ label: "Posts", path: "/posts" }] : []),
    ...(counts.products ? [{ label: "Store", path: "/store" }] : []),
    ...(open ? [{ label: "Membership", path: "/membership" }] : []),
  ];
  return (
    <>
      <div className={COLUMN}>
        <ChannelHeader channel={channel} own={own} notify={await subscription(me?.id, channel.id)} signedIn={Boolean(me)} join={join} />
      </div>
      <div className="border-b border-outline">
        <div className={COLUMN}>
          <ChannelTabs handle={channel.handle} tabs={tabs} />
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
        <div className="size-40 rounded-full bg-skeleton" />
        <div className="flex-1 space-y-3">
          <div className="h-9 w-72 rounded bg-skeleton" />
          <div className="h-5 w-96 rounded bg-skeleton" />
        </div>
      </div>
    </div>
  );
}

export default function ChannelLayout({ children, params }: LayoutProps<"/[handle]">) {
  return (
    <div className="pb-10">
      <Suspense fallback={<HeaderSkeleton />}>
        <Header params={params} />
      </Suspense>
      <div className={COLUMN}>{children}</div>
    </div>
  );
}
