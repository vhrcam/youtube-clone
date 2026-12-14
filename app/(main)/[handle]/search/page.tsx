import type { Metadata } from "next";
import { Suspense } from "react";
import Unavailable from "@/components/Unavailable";
import VideoListItem from "@/components/video/VideoListItem";
import { channelSearch } from "@/lib/channels";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/search">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Results({ params, searchParams }: PageProps<"/[handle]/search">) {
  const [{ handle }, { query }] = await Promise.all([params, searchParams]);
  const channel = await channelFromParam(handle);
  if (!channel) return <Unavailable />;
  const q = typeof query === "string" ? query : "";
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  const results = q ? await channelSearch(channel.id, q, me?.id ?? null) : [];
  if (!results.length) return <p className="py-10 text-base">This channel has no content that matches &quot;{q}&quot;</p>;
  return (
    <div className="max-w-[1096px] space-y-4 pt-6">
      {results.map((v) => (
        <VideoListItem key={v.id} video={v} now={now} signedIn={Boolean(me)} description={v.description} showChannel={false} thumbClass="w-[246px]" />
      ))}
    </div>
  );
}

export default function ChannelSearch(props: PageProps<"/[handle]/search">) {
  return (
    <Suspense>
      <Results {...props} />
    </Suspense>
  );
}
