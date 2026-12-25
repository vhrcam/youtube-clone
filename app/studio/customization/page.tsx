import type { Metadata } from "next";
import { Suspense } from "react";
import { ReadOnly } from "@/components/studio/Access";
import CustomizeHome from "@/components/studio/CustomizeHome";
import CustomizeProfile from "@/components/studio/CustomizeProfile";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { homeLayout } from "@/lib/channelHome";
import { getChannel } from "@/lib/channels";
import { placeholders, run } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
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
    <ReadOnly>
      <CustomizeHome
        handle={handle}
        initial={layout}
        videos={videos.rows.map((r) => ({ id: r.id as string, title: r.title as string, duration: Number(r.duration), views: Number(r.views), thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault") }))}
        playlists={playlists.rows.map((r) => ({ id: r.id as string, title: r.title as string, count: Number(r.count) }))}
        channels={channels.rows.map((r) => ({ id: r.id as string, name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) }))}
      />
    </ReadOnly>
  );
}

async function Profile({ searchParams }: { searchParams: PageProps<"/studio/customization">["searchParams"] }) {
  const [me, params] = await Promise.all([access("view"), searchParams]);
  if (!me) return <NoAccess />;
  if (params.tab === "home") return <Home channelId={me.channel.id} handle={me.channel.handle} />;
  const [channel, extra] = await Promise.all([getChannel(me.channel.id), run("select contact_email, watermark_id, watermark_mode, watermark_start, show_collabs from channels where id = ?", [me.channel.id])]);
  if (!channel) return <NoAccess />;
  const x = extra.rows[0];
  return (
    <ReadOnly>
      <CustomizeProfile
        key={`${channel.name}:${channel.handle}:${channel.avatar}:${channel.banner}:${x?.watermark_id}:${x?.watermark_mode}:${x?.watermark_start}:${x?.show_collabs}`}
        initial={{
          name: channel.name,
          handle: channel.handle,
          description: channel.description,
          links: channel.links,
          email: (x?.contact_email as string | null) ?? "",
          avatar: channel.avatar,
          banner: channel.banner,
          watermark: mediaUrl(x?.watermark_id as string | null),
          watermarkMode: x?.watermark_mode === "custom" || x?.watermark_mode === "entire" ? x.watermark_mode : "end",
          watermarkStart: Number(x?.watermark_start ?? 0),
          showCollabs: Boolean(x?.show_collabs),
        }}
      />
    </ReadOnly>
  );
}

export default function Customization({ searchParams }: PageProps<"/studio/customization">) {
  return (
    <Suspense>
      <Profile searchParams={searchParams} />
    </Suspense>
  );
}
