import type { Metadata } from "next";
import { Suspense } from "react";
import ChannelGrid from "@/components/channel/ChannelGrid";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/videos">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Content({ params, searchParams }: PageProps<"/[handle]/videos">) {
  const [{ handle }, { sort }] = await Promise.all([params, searchParams]);
  return <ChannelGrid handle={handle} sortParam={sort} shorts={false} />;
}

export default function ChannelVideos(props: PageProps<"/[handle]/videos">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
