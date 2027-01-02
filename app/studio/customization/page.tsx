import type { Row } from "@libsql/client";
import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import { ReadOnly } from "@/components/studio/Access";
import Customize from "@/components/studio/customize/Customize";
import type { Profile } from "@/components/studio/customize/ProfileTab";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { homeLayout, playlistPreviews, sectionPreviews } from "@/lib/channelHome";
import { getChannel } from "@/lib/channels";
import { placeholders, run } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { channelTexts } from "@/lib/translations";
import { BANNERABLE } from "@/lib/videoBanner";
import { PUBLIC, thumbnailUrl, videoFiles } from "@/lib/videos";

export const metadata: Metadata = { title: "Channel customization" };

async function Content({ searchParams }: { searchParams: PageProps<"/studio/customization">["searchParams"] }) {
  const [me, params] = await Promise.all([access("view"), searchParams]);
  const id = me?.channel.id ?? "";
  const channel = await getChannel(id);
  if (!channel) return <NoAccess />;
  const layout = await homeLayout(id);
  const featured = [...new Set(layout.sections.flatMap((s) => s.channelIds ?? []))];
  const [extra, videos, banners, playlists, previews, channels, translations] = await Promise.all([
    run("select language, contact_email, watermark_id, watermark_mode, watermark_start, show_collabs from channels where id = ?", [id]),
    run(
      `select v.id, v.title, v.duration, v.views, v.updated_at, v.channel_id from videos v
       where (v.channel_id = ? or v.id = ?) and ${PUBLIC} and v.is_short = 0 order by v.published_at desc`,
      [id, layout.featured],
    ),
    run(`select v.id, v.title, v.duration, v.views, v.updated_at, v.edited_at, v.storyboard from videos v where v.channel_id = ? and ${BANNERABLE} order by v.created_at desc`, [id]),
    playlistPreviews(id),
    sectionPreviews(id),
    run(`select id, name, handle, avatar_id from channels where id in (${placeholders(featured.length)})`, featured),
    channelTexts(id),
  ]);
  const x = extra.rows[0];
  const toVideo = (r: Row) => ({ id: r.id as string, title: r.title as string, duration: Number(r.duration), views: Number(r.views), thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault") });
  const spots = videos.rows.map(toVideo);
  const profile: Profile = {
    id,
    name: channel.name,
    verified: channel.verified,
    handle: channel.handle,
    pronouns: channel.pronouns?.list ?? [],
    pronounsWho: channel.pronouns?.who ?? "everyone",
    description: channel.description,
    language: (x.language as string | null) ?? "",
    translations,
    links: channel.links,
    email: (x.contact_email as string | null) ?? "",
    banner: channel.banner,
    bannerVideo: channel.bannerVideo,
    avatar: channel.avatar,
    watermark: mediaUrl(x.watermark_id as string | null),
    watermarkMode: x.watermark_mode === "custom" || x.watermark_mode === "entire" ? x.watermark_mode : "end",
    watermarkStart: Number(x.watermark_start ?? 0),
    showCollabs: Boolean(x.show_collabs),
  };
  return (
    <ReadOnly>
      <Customize
        key={JSON.stringify([profile, layout])}
        active={params.tab === "home" ? "home" : "profile"}
        profile={profile}
        layout={layout}
        options={{
          videos: spots.filter((_, i) => videos.rows[i].channel_id === id),
          spots,
          playlists,
          previews,
        }}
        bannerVideos={banners.rows.map((r) => ({ ...toVideo(r), storyboard: videoFiles(r).storyboard }))}
        channels={channels.rows.map((r) => ({ id: r.id as string, name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) }))}
      />
    </ReadOnly>
  );
}

export default function Customization({ searchParams }: PageProps<"/studio/customization">) {
  return (
    <PageSuspense>
      <Content searchParams={searchParams} />
    </PageSuspense>
  );
}
