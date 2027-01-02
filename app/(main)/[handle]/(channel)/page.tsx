import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import Avatar from "@/components/Avatar";
import EmptyChannel from "@/components/channel/EmptyChannel";
import MemberShelf from "@/components/channel/MemberShelf";
import Shelf from "@/components/channel/Shelf";
import SubscribeButton from "@/components/channel/SubscribeButton";
import ClipTile from "@/components/clips/ClipTile";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import PostTile from "@/components/posts/PostTile";
import ProductCard from "@/components/shopping/ProductCard";
import Unavailable from "@/components/Unavailable";
import HoverPreview from "@/components/video/HoverPreview";
import PlaylistCard from "@/components/video/PlaylistCard";
import Thumbnail from "@/components/video/Thumbnail";
import SmallCard from "@/components/video/SmallCard";
import { ShortsCard } from "@/components/video/VideoCard";
import { channelForYou, homeLayout, publicSubscriptions } from "@/lib/channelHome";
import { channelCollabs, channelVideos as channelUploads, getChannel, membersOnlyVideos } from "@/lib/channels";
import { topClips } from "@/lib/clips";
import { formatAgo, formatAgoShort, formatFullViews, formatSubscribers } from "@/lib/format";
import { SECTION_LABEL, type HomeSection } from "@/lib/homeSections";
import { joinState, membershipsOpen, recognitionShelf } from "@/lib/memberships";
import { channelPlaylists, getPlaylist, playlistEntries } from "@/lib/playlists";
import { channelPosts } from "@/lib/posts";
import { viewer } from "@/lib/session";
import { channelProducts } from "@/lib/shopping";
import { subscription } from "@/lib/subscriptions";
import { requestTime } from "@/lib/time";
import { getVideo } from "@/lib/videos";
import { channelFromParam, channelTabs } from "../data";

const channelVideos: typeof channelUploads = (id, options) => channelUploads(id, { ...options, collabs: true });

type Ctx = { channelId: string; handle: string; viewerId: string | null; signedIn: boolean; now: number; own: boolean };

const named = (title?: string | null) => title && <span translate="no">{title}</span>;

async function Channels({ title, ids, ctx }: { title: ReactNode; ids: string[]; ctx: Ctx }) {
  const channels = (await Promise.all(ids.map(getChannel))).filter((c) => c != null).filter((c) => !c.hidden);
  if (!channels.length) return null;
  const notify = await Promise.all(channels.map((c) => (ctx.viewerId ? subscription(ctx.viewerId, c.id) : null)));
  return (
    <Shelf
      title={title}
      itemClass="w-[180px]"
      items={channels.map((c, i) => (
        <div key={c.id} className="flex flex-col items-center px-2 text-center">
          <Link href={`/@${c.handle}`} aria-label={c.name}>
            <Avatar src={c.avatar} name={c.name} size={103} />
          </Link>
          <Link translate="no" href={`/@${c.handle}`} className="mt-3 line-clamp-2 text-sm font-medium">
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
  const { channelId, handle, viewerId, signedIn, now, own } = ctx;
  const card = (v: Awaited<ReturnType<typeof channelVideos>>[number]) => <SmallCard key={v.id} video={v} now={now} signedIn={signedIn} showChannel={v.channel.id !== channelId} />;
  const short = (v: Awaited<ReturnType<typeof channelVideos>>[number]) => <ShortsCard key={v.id} video={v} signedIn={signedIn} />;
  const shortsIcon = <Icon name="shorts" className="text-[#ff0033]" />;
  switch (section.type) {
    case "foryou": {
      const list = viewerId && !own ? await channelForYou(channelId, viewerId, section, now) : [];
      return list.length ? <Shelf title="For You" items={list.map(card)} /> : null;
    }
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
      return list.length ? <Shelf title="Shorts" icon={shortsIcon} items={list.map(short)} /> : null;
    }
    case "popular_shorts": {
      const list = await channelVideos(channelId, { viewerId, shorts: true, sort: "popular", limit: 12 });
      return list.length ? <Shelf title="Popular Shorts" icon={shortsIcon} items={list.map(short)} /> : null;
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
    case "multiple": {
      const all = await channelPlaylists(channelId, viewerId);
      const list = (section.playlistIds ?? []).flatMap((id) => all.find((p) => p.id === id) ?? []);
      return list.length ? <Shelf title={named(section.title) || "Playlists"} items={list.map((p) => <PlaylistCard key={p.id} playlist={p} />)} /> : null;
    }
    case "members": {
      const list = (await membershipsOpen(channelId)) ? await membersOnlyVideos(channelId, viewerId) : [];
      return list.length ? <Shelf title={SECTION_LABEL.members} items={list.slice(0, 12).map(card)} /> : null;
    }
    case "clips": {
      const list = await topClips(channelId);
      return list.length ? <Shelf title={SECTION_LABEL.clips} items={list.map((c) => <ClipTile key={c.id} clip={c} now={now} />)} /> : null;
    }
    case "products": {
      const list = await channelProducts(channelId);
      return list.length ? <Shelf title={named(list[0].store.name)} href={`/@${handle}/store`} itemClass="w-[180px]" items={list.slice(0, 12).map((p) => <ProductCard key={p.id} product={p} />)} /> : null;
    }
    case "collabs": {
      const list = await channelCollabs(channelId, viewerId);
      const [shorts, videos] = [list.filter((v) => v.isShort), list.filter((v) => !v.isShort)];
      return (
        <>
          {videos.length > 0 && <Shelf title={SECTION_LABEL.collabs} items={videos.map(card)} />}
          {shorts.length > 0 && <Shelf title={SECTION_LABEL.collabs} icon={shortsIcon} items={shorts.map(short)} />}
        </>
      );
    }
    case "posts": {
      const { items } = await channelPosts(channelId, viewerId, { limit: 9 });
      const list = items.filter((p) => !p.locked);
      return list.length ? <Shelf title="Posts" itemClass="w-[min(412px,100%)]" items={list.map((p) => <PostTile key={p.id} post={p} ago={formatAgo(p.createdAt, now)} />)} /> : null;
    }
    case "subscriptions":
      return <Channels title={SECTION_LABEL.subscriptions} ids={await publicSubscriptions(channelId)} ctx={ctx} />;
    case "channels":
      return <Channels title={named(section.title) || SECTION_LABEL.channels} ids={section.channelIds ?? []} ctx={ctx} />;
  }
}

async function Spotlight({ id, ctx, hideWatched }: { id: string; ctx: Ctx; hideWatched: boolean }) {
  const video = await getVideo(id, ctx.viewerId);
  if (!video || video.visibility !== "public" || video.membersOnly || video.status !== "ready") return null;
  if (hideWatched && (video.progress ?? 0) >= 0.9) return null;
  const href = `/watch?v=${video.id}`;
  return (
    <section className="flex gap-6 py-6 max-sm:flex-col">
      <Link href={href} className="w-[424px] max-w-[45%] shrink-0 max-sm:w-full max-sm:max-w-full">
        <HoverPreview video={video} className="overflow-hidden rounded-xl">
          <Thumbnail src={video.thumbnail} duration={video.duration} progress={video.progress} />
        </HoverPreview>
      </Link>
      <div className="min-w-0 max-w-[424px]">
        <Link href={href}>
          <h2 translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{video.title}</h2>
        </Link>
        <p className="mt-4 text-xs leading-[18px] text-muted">
          {formatFullViews(video.views)} • {formatAgoShort(video.publishedAt, ctx.now)}
        </p>
        {video.description && <p translate="no" className="mt-[18px] line-clamp-6 text-sm leading-5 whitespace-pre-line">{video.description}</p>}
        {video.description && (
          <Link href={href} className="mt-3 inline-block text-xs leading-[18px] font-medium text-muted uppercase">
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
  if (!layout.home) {
    const [first] = await channelTabs(channel, own);
    if (first) redirect(`/@${channel.handle}${first.path}`);
  }
  const ctx: Ctx = { channelId: channel.id, handle: channel.handle, viewerId: me?.id ?? null, signedIn: Boolean(me), now, own };
  const subscribed = own || (me ? (await subscription(me.id, channel.id)) != null : false);
  const spotlight = subscribed ? layout.featured : layout.trailer;
  const [hasVideos] = await Promise.all([channelVideos(channel.id, { viewerId: null, limit: 1 }), channelVideos(channel.id, { viewerId: null, shorts: true, limit: 1 })]).then((r) => [r.some((x) => x.length)]);
  const collabs = layout.sections.some((s) => s.type === "collabs") ? await channelCollabs(channel.id, null, 1) : [];
  if (!hasVideos && !collabs.length) return <EmptyChannel own={own} />;
  const [shelf, join] = await Promise.all([recognitionShelf(channel.id, me?.id), own ? null : joinState(channel.id, me?.id)]);
  return (
    <div>
      {shelf && <MemberShelf channel={{ id: channel.id, name: channel.name }} members={shelf} join={join} signedIn={Boolean(me)} />}
      {spotlight && <Spotlight id={spotlight} ctx={ctx} hideWatched={!own} />}
      {layout.sections.map((s, i) => (
        <Section key={`${s.type}-${i}`} section={s} ctx={ctx} />
      ))}
    </div>
  );
}

export default function ChannelHome({ params }: PageProps<"/[handle]">) {
  return (
    <PageSuspense>
      <Home params={params} />
    </PageSuspense>
  );
}
