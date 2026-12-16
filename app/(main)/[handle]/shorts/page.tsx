import type { Metadata } from "next";
import { Suspense } from "react";
import ChannelGrid from "@/components/channel/ChannelGrid";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/shorts">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Content({ params, searchParams }: PageProps<"/[handle]/shorts">) {
  const [{ handle }, { sort }] = await Promise.all([params, searchParams]);
  return <ChannelGrid handle={handle} sortParam={sort} kind="shorts" />;
}

export default function ChannelShorts(props: PageProps<"/[handle]/shorts">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
