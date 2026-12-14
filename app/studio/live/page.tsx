import type { Metadata } from "next";
import { Suspense } from "react";
import GoLive from "@/components/studio/GoLive";
import NoChannel from "@/components/studio/NoChannel";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Live control room" };

async function Live() {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  return <GoLive channel={{ name: me.channel.name, avatar: me.channel.avatar }} />;
}

export default function LivePage() {
  return (
    <Suspense>
      <Live />
    </Suspense>
  );
}
