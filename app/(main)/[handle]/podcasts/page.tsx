import type { Metadata } from "next";
import { Suspense } from "react";
import FormatPlaylists from "@/components/channel/FormatPlaylists";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/podcasts">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Content({ params }: PageProps<"/[handle]/podcasts">) {
  return <FormatPlaylists handle={(await params).handle} format="podcast" />;
}

export default function ChannelPodcasts(props: PageProps<"/[handle]/podcasts">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
