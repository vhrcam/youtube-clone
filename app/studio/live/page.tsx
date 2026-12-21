import type { Metadata } from "next";
import { Suspense } from "react";
import GoLive from "@/components/studio/GoLive";
import NoChannel from "@/components/studio/NoChannel";
import { run } from "@/lib/db";
import { membershipsOpen } from "@/lib/memberships";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Live control room" };

async function Live() {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  const { rows } = await run("select id, title, description, category, live_scheduled_at from videos where channel_id = ? and live = 'upcoming' order by live_scheduled_at", [me.channel.id]);
  const upcoming = rows.map((r) => ({ id: r.id as string, title: r.title as string, description: r.description as string, category: r.category as string, at: Number(r.live_scheduled_at) }));
  return <GoLive channel={{ name: me.channel.name, avatar: me.channel.avatar }} upcoming={upcoming} members={await membershipsOpen(me.channel.id)} />;
}

export default function LivePage() {
  return (
    <Suspense>
      <Live />
    </Suspense>
  );
}
