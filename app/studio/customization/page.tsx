import type { Metadata } from "next";
import { Suspense } from "react";
import CustomizeHome from "@/components/studio/CustomizeHome";
import CustomizeProfile from "@/components/studio/CustomizeProfile";
import NoChannel from "@/components/studio/NoChannel";
import { homeLayout } from "@/lib/channelHome";
import { getChannel } from "@/lib/channels";
import { placeholders, run } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { viewer } from "@/lib/session";
import { thumbnailUrl } from "@/lib/videos";

export const metadata: Metadata = { title: "Channel customization" };

async function Home({ channelId, handle }: { channelId: string; handle: string }) {
  const layout = await homeLayout(channelId);
  const featured = [...new Set(layout.sections.flatMap((s) => s.channelIds ?? []))];
  const [videos, playlists, channels] = await Promise.all([
    run(
      `select id, title, duration, views, updated_at from videos
       where channel_id = ? and visibility = 'public' and status = 'ready' and is_short = 0 order by published_at desc`,
      [channelId],
    ),
    run(
      `select p.id, p.title, (select count(*) from playlist_items i where i.playlist_id = p.id) count
       from playlists p join channels c on c.user_id = p.user_id
       where c.id = ? and p.visibility = 'public' and p.kind = 'custom' order by p.updated_at desc`,
      [channelId],
    ),
    featured.length ? run(`select id, name, handle, avatar_id from channels where id in (${placeholders(featured.length)})`, featured) : { rows: [] },
  ]);
  return (
    <CustomizeHome
      handle={handle}
      initial={layout}
      videos={videos.rows.map((r) => ({ id: r.id as string, title: r.title as string, duration: Number(r.duration), views: Number(r.views), thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault") }))}
      playlists={playlists.rows.map((r) => ({ id: r.id as string, title: r.title as string, count: Number(r.count) }))}
      channels={channels.rows.map((r) => ({ id: r.id as string, name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) }))}
    />
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<"/studio/customization">["searchParams"] }) {
  const [me, params] = await Promise.all([viewer(), searchParams]);
  if (!me?.channel) return <NoChannel />;
  if (params.tab === "home") return <Home channelId={me.channel.id} handle={me.channel.handle} />;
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

export default function Customization({ searchParams }: PageProps<"/studio/customization">) {
  return (
    <Suspense>
      <Profile searchParams={searchParams} />
    </Suspense>
  );
}
