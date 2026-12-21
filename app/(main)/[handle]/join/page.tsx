import type { Metadata } from "next";
import { Suspense } from "react";
import OpenJoin from "@/components/channel/OpenJoin";
import ChannelHome from "../page";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/join">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Opener({ params }: { params: PageProps<"/[handle]/join">["params"] }) {
  const channel = await channelFromParam((await params).handle);
  return channel ? <OpenJoin channelId={channel.id} /> : null;
}

export default function ChannelJoin(props: PageProps<"/[handle]/join">) {
  return (
    <>
      <ChannelHome {...props} />
      <Suspense>
        <Opener params={props.params} />
      </Suspense>
    </>
  );
}
