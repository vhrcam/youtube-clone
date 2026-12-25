import type { Metadata } from "next";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import JoinButton from "@/components/channel/JoinButton";
import Unavailable from "@/components/Unavailable";
import VideoCard from "@/components/video/VideoCard";
import { membersOnlyVideos } from "@/lib/channels";
import { channelLevels, joinState, membership } from "@/lib/memberships";
import { viewer } from "@/lib/session";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/membership">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Content({ params }: { params: PageProps<"/[handle]/membership">["params"] }) {
  const channel = await channelFromParam((await params).handle);
  if (!channel) return <Unavailable />;
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  const own = me?.channel?.id === channel.id;
  const [join, levels, mine, videos] = await Promise.all([joinState(channel.id, me?.id), channelLevels(channel.id), membership(me?.id, channel.id), membersOnlyVideos(channel.id, me?.id ?? null)]);
  if (!join || !levels.length) return <Unavailable />;
  return (
    <div className="pt-6">
      <section className="flex flex-wrap items-center gap-6 rounded-xl bg-chip px-6 py-5">
        <Avatar src={channel.avatar} name={channel.name} size={64} />
        <div className="min-w-[240px] flex-1">
          <h2 className="text-xl leading-7 font-semibold">{mine ? `You're a member at ${mine.level}` : `Join ${channel.name}`}</h2>
          <p className="mt-1 text-sm text-muted">
            {mine
              ? `Member since ${new Date(mine.since).toLocaleDateString("en-US", { month: "short", year: "numeric" })}. Thanks for supporting ${channel.name}!`
              : `Get loyalty badges, custom emoji and members-only content. From ${formatMoney(levels[0].price)}/month.`}
          </p>
        </div>
        {!own && <JoinButton channel={{ id: channel.id, name: channel.name }} signedIn={Boolean(me)} member={join.member} />}
      </section>
      <h2 className="mt-8 text-xl font-bold">Members-only videos</h2>
      {videos.length ? (
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-x-4 gap-y-10">
          {videos.map((v) => (
            <VideoCard key={v.id} video={v} now={now} signedIn={Boolean(me)} showChannel={false} />
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">This channel hasn&apos;t posted any members-only videos yet.</p>
      )}
    </div>
  );
}

export default function ChannelMembership({ params }: PageProps<"/[handle]/membership">) {
  return (
    <Suspense>
      <Content params={params} />
    </Suspense>
  );
}
