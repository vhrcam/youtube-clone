import type { Metadata } from "next";
import { Suspense } from "react";
import FormatPlaylists from "@/components/channel/FormatPlaylists";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/courses">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Content({ params }: PageProps<"/[handle]/courses">) {
  return <FormatPlaylists handle={(await params).handle} format="course" />;
}

export default function ChannelCourses(props: PageProps<"/[handle]/courses">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
