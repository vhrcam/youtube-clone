import type { Metadata } from "next";
import { Suspense } from "react";
import CustomizeProfile from "@/components/studio/CustomizeProfile";
import NoChannel from "@/components/studio/NoChannel";
import { getChannel } from "@/lib/channels";
import { run } from "@/lib/db";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Channel customization" };

async function Profile() {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  const [channel, contact] = await Promise.all([getChannel(me.channel.id), run("select contact_email from channels where id = ?", [me.channel.id])]);
  if (!channel) return <NoChannel />;
  return (
    <CustomizeProfile
      key={`${channel.name}:${channel.handle}:${channel.avatar}:${channel.banner}`}
      initial={{
        name: channel.name,
        handle: channel.handle,
        description: channel.description,
        links: channel.links,
        email: (contact.rows[0]?.contact_email as string | null) ?? "",
        avatar: channel.avatar,
        banner: channel.banner,
      }}
    />
  );
}

export default function Customization() {
  return (
    <Suspense>
      <Profile />
    </Suspense>
  );
}
