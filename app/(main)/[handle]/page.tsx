import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import EmptyChannel from "@/components/channel/EmptyChannel";
import MemberShelf from "@/components/channel/MemberShelf";
import Shelf from "@/components/channel/Shelf";
import SubscribeButton from "@/components/channel/SubscribeButton";
import { Icon } from "@/components/icons";
import PostTile from "@/components/posts/PostTile";
import Unavailable from "@/components/Unavailable";
import HoverPreview from "@/components/video/HoverPreview";
import PlaylistCard from "@/components/video/PlaylistCard";
import Thumbnail from "@/components/video/Thumbnail";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { homeLayout } from "@/lib/channelHome";
import { joinState, recognitionShelf } from "@/lib/memberships";
import { channelCollabs, channelVideos as channelUploads, getChannel } from "@/lib/channels";
import { formatAgo, formatSubscribers, formatViews } from "@/lib/format";
import { SECTION_LABEL, type HomeSection } from "@/lib/homeSections";
import { channelPlaylists, getPlaylist, playlistEntries } from "@/lib/playlists";
import { channelPosts } from "@/lib/posts";
import { viewer } from "@/lib/session";
import { subscription } from "@/lib/subscriptions";
import { requestTime } from "@/lib/time";
import { getVideo } from "@/lib/videos";
import { channelFromParam } from "./data";

export async function generateMetadata({ params }: PageProps<"/[handle]">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

const channelVideos: typeof channelUploads = (id, options) => channelUploads(id, { ...options, collabs: true });

type Ctx = { channelId: string; viewerId: string | null; signedIn: boolean; now: number; own: boolean };

async function FeaturedChannels({ section, ctx }: { section: HomeSection; ctx: Ctx }) {
  const channels = (await Promise.all((section.channelIds ?? []).map((id) => getChannel(id)))).filter((c) => c != null).filter((c) => !c.hidden);
  if (!channels.length) return null;
  const notify = await Promise.all(channels.map((c) => (ctx.viewerId ? subscription(ctx.viewerId, c.id) : null)));
  return (
    <Shelf
      title={section.title || SECTION_LABEL.channels}
      itemClass="w-[180px]"
      items={channels.map((c, i) => (
        <div key={c.id} className="flex flex-col items-center px-2 text-center">
          <Link href={`/@${c.handle}`} aria-label={c.name}>
            <Avatar src={c.avatar} name={c.name} size={103} />
          </Link>
          <Link href={`/@${c.handle}`} className="mt-3 line-clamp-2 text-sm font-medium">
            {c.name}
          </Link>
          <p className="mt-0.5 text-xs text-muted">{formatSubscribers(c.subscriberCount)}</p>
          <div className="mt-3">
            <SubscribeButton channel={{ id: c.id, name: c.name }} initial={notify[i]} signedIn={ctx.signedIn} />
          </div>
        </div>
      ))}
    />
  );
}

async function Section({ section, ctx }: { section: HomeSection; ctx: Ctx }) {
  const { channelId, viewerId, signedIn, now } = ctx;
  const card = (v: Awaited<ReturnType<typeof channelVideos>>[number]) => <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} showChannel={false} />;
  const short = (v: Awaited<ReturnType<typeof channelVideos>>[number]) => <ShortsCard key={v.id} video={v} signedIn={signedIn} />;
  const shortsIcon = <Icon name="shorts" className="text-[#ff0033]" />;
  switch (section.type) {
    case "videos": {
      const list = await channelVideos(channelId, { viewerId, live: false, limit: 12 });
      return list.length ? <Shelf title="Videos" playAll={`/watch?v=${list[0].id}`} items={list.map(card)} /> : null;
    }
    case "popular": {
      const list = await channelVideos(channelId, { viewerId, live: false, sort: "popular", limit: 12 });
      return list.length ? <Shelf title="Popular videos" items={list.map(card)} /> : null;
    }
    case "shorts": {
      const list = await channelVideos(channelId, { viewerId, shorts: true, limit: 12 });
      return list.length ? <Shelf title="Shorts" icon={shortsIcon} itemClass="w-[203px]" items={list.map(short)} /> : null;
    }
    case "popular_shorts": {
      const list = await channelVideos(channelId, { viewerId, shorts: true, sort: "popular", limit: 12 });
      return list.length ? <Shelf title="Popular Shorts" icon={shortsIcon} itemClass="w-[203px]" items={list.map(short)} /> : null;
    }
    case "live":
    case "past_live": {
      const list = (await channelVideos(channelId, { viewerId, live: true, limit: 24 })).filter((v) => (section.type === "live" ? v.live === "live" : v.live === "ended")).slice(0, 12);
      return list.length ? <Shelf title={SECTION_LABEL[section.type]} items={list.map(card)} /> : null;
    }
    case "upcoming": {
      const [streams, uploads] = await Promise.all([channelVideos(channelId, { viewerId, live: true, limit: 24 }), channelVideos(channelId, { viewerId, live: false, limit: 60 })]);
      const list = [...streams.filter((v) => v.liveAt != null), ...uploads.filter((v) => v.premiereAt != null && v.premiereAt > now)]
        .sort((a, b) => (a.liveAt ?? a.premiereAt ?? 0) - (b.liveAt ?? b.premiereAt ?? 0))
        .slice(0, 12);
      return list.length ? <Shelf title="Upcoming live streams" items={list.map(card)} /> : null;
    }
    case "playlists": {
      const list = await channelPlaylists(channelId, viewerId);
      return list.length ? <Shelf title="Created playlists" items={list.map((p) => <PlaylistCard key={p.id} playlist={p} />)} /> : null;
    }
    case "playlist": {
      const detail = section.playlistId ? await getPlaylist(section.playlistId, viewerId) : null;
      const list = detail ? await playlistEntries(detail, viewerId, 12) : [];
      return detail && list.length ? <Shelf title={detail.title} playAll={`/watch?v=${list[0].id}&list=${detail.id}`} items={list.map(card)} /> : null;
    }
    case "collabs": {
      const list = await channelCollabs(channelId, viewerId);
      const [shorts, videos] = [list.filter((v) => v.isShort), list.filter((v) => !v.isShort)];
      return (
        <>
          {videos.length > 0 && <Shelf title={SECTION_LABEL.collabs} items={videos.map(card)} />}
          {shorts.length > 0 && <Shelf title={SECTION_LABEL.collabs} icon={shortsIcon} itemClass="w-[203px]" items={shorts.map(short)} />}
        </>
      );
    }
    case "posts": {
      const { items } = await channelPosts(channelId, viewerId, { limit: 9 });
      const list = items.filter((p) => !p.locked);
      return list.length ? <Shelf title="Posts" itemClass="w-[min(412px,100%)]" items={list.map((p) => <PostTile key={p.id} post={p} ago={formatAgo(p.createdAt, now)} />)} /> : null;
    }
    case "channels":
      return <FeaturedChannels section={section} ctx={ctx} />;
  }
}

async function Spotlight({ id, ctx, hideWatched }: { id: string; ctx: Ctx; hideWatched: boolean }) {
  const video = await getVideo(id, ctx.viewerId);
  if (!video || video.visibility !== "public" || video.status !== "ready") return null;
  if (hideWatched && (video.progress ?? 0) >= 0.9) return null;
  const href = `/watch?v=${video.id}`;
  return (
    <section className="flex gap-6 border-b border-divider py-6">
      <Link href={href} className="w-[424px] max-w-[45%] shrink-0">
        <HoverPreview video={video} className="overflow-hidden rounded-xl">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} />
        </HoverPreview>
      </Link>
      <div className="min-w-0 max-w-[600px]">
        <Link href={href}>
          <h2 className="line-clamp-2 text-lg leading-[26px]">{video.title}</h2>
        </Link>
        <p className="mt-2 text-xs leading-[18px] text-muted">
          {formatViews(video.views)} • {formatAgo(video.publishedAt, ctx.now)}
        </p>
        {video.description && <p className="mt-3 line-clamp-4 text-xs leading-[18px] whitespace-pre-line text-muted">{video.description}</p>}
        {video.description && (
          <Link href={href} className="mt-3 inline-block text-sm font-medium">
            Read more
          </Link>
        )}
      </div>
    </section>
  );
}

async function Home({ params }: { params: PageProps<"/[handle]">["params"] }) {
  const channel = await channelFromParam((await params).handle);
  if (!channel) return <Unavailable />;
  const [me, now, layout] = await Promise.all([viewer(), requestTime(), homeLayout(channel.id)]);
  const own = me?.channel?.id === channel.id;
  const ctx: Ctx = { channelId: channel.id, viewerId: me?.id ?? null, signedIn: Boolean(me), now, own };
  const subscribed = own || (me ? (await subscription(me.id, channel.id)) != null : false);
  const spotlight = subscribed ? layout.featured : layout.trailer;
  const [hasVideos] = await Promise.all([channelVideos(channel.id, { viewerId: null, limit: 1 }), channelVideos(channel.id, { viewerId: null, shorts: true, limit: 1 })]).then((r) => [r.some((x) => x.length)]);
  const collabs = layout.sections.some((s) => s.type === "collabs") ? await channelCollabs(channel.id, null, 1) : [];
  if (!hasVideos && !collabs.length) return <EmptyChannel own={own} />;
  const [shelf, join] = await Promise.all([recognitionShelf(channel.id, me?.id), own ? null : joinState(channel.id, me?.id)]);
  return (
    <div>
      {shelf && <MemberShelf channel={{ id: channel.id, name: channel.name }} members={shelf} join={join} signedIn={Boolean(me)} />}
      {spotlight && <Spotlight id={spotlight} ctx={ctx} hideWatched={subscribed && !own} />}
      {layout.sections.map((s, i) => (
        <Section key={`${s.type}-${i}`} section={s} ctx={ctx} />
      ))}
    </div>
  );
}

export default function ChannelHome({ params }: PageProps<"/[handle]">) {
  return (
    <Suspense>
      <Home params={params} />
    </Suspense>
  );
}
