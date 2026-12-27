import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import CollabTable, { CollabShelf } from "@/components/studio/CollabTable";
import ContentTable from "@/components/studio/ContentTable";
import NoAccess from "@/components/studio/NoAccess";
import PlaylistTable from "@/components/studio/PlaylistTable";
import PostTable from "@/components/studio/PostTable";
import PromotionsTable from "@/components/studio/PromotionsTable";
import { tab as tabStyle, tabs } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { collabVideos } from "@/lib/collabs";
import { channelPosts } from "@/lib/posts";
import { averageCosts, channelPromotions, promotableVideos } from "@/lib/promotions";
import { topEarning } from "@/lib/revenue";
import { isPartner, studioPlaylists, studioVideos } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel content" };

const TABS = [
  ["videos", "Videos"],
  ["shorts", "Shorts"],
  ["live", "Live"],
  ["posts", "Posts"],
  ["playlists", "Playlists"],
  ["podcasts", "Podcasts"],
  ["promotions", "Promotions"],
] as const;

async function Promotions({ channel, promote }: { channel: { id: string; name: string; avatar: string | null }; promote?: string }) {
  const now = await requestTime();
  const [promotions, videos, costs] = await Promise.all([channelPromotions(channel.id, now), promotableVideos(channel.id), averageCosts(now)]);
  return <PromotionsTable key={promote} promotions={promotions} videos={videos} channel={{ name: channel.name, avatar: channel.avatar }} costs={costs} now={now} promote={promote} />;
}

async function Videos({ tab, q, channelId }: { tab: "videos" | "shorts" | "live"; q: string; channelId: string }) {
  const now = await requestTime();
  const [all, partner, money] = await Promise.all([studioVideos(channelId, tab), isPartner(channelId), access("revenue")]);
  const since = Math.min(now - 1, ...all.map((v) => Math.min(v.createdAt, v.publishedAt ?? now)));
  const earned = partner && money ? await topEarning(channelId, since, now, all.length) : null;
  const videos = all.filter((v) => !q || v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
  return <ContentTable key={tab} videos={videos} now={now} live={tab === "live"} partner={partner} revenue={earned && Object.fromEntries(earned.map((v) => [v.id, v.revenue]))} />;
}

async function Content({ searchParams }: { searchParams: PageProps<"/studio/content">["searchParams"] }) {
  const [me, params] = await Promise.all([access("view"), searchParams]);
  if (!me) return <NoAccess />;
  if (params.tab === "collaborations") {
    return (
      <div className="px-8 pt-6 pb-10">
        <div className="mb-4 flex items-center gap-2">
          <Link href="/studio/content" aria-label="Back to channel content" className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="back" />
          </Link>
          <h1 className="text-[32px] leading-10 font-bold">Collaborations</h1>
        </div>
        <div className="overflow-x-auto">
          <CollabTable videos={await collabVideos(me.channel.id)} />
        </div>
      </div>
    );
  }
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? "videos";
  const lists = tab === "playlists" || tab === "podcasts";
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";
  const posts = tab === "posts" ? (await channelPosts(me.channel.id, me.id, { limit: 100, view: "all" })).items : [];
  const collabs = tab === "videos" && !q ? await collabVideos(me.channel.id) : [];
  const playlists = lists ? (await studioPlaylists(me.ownerId)).filter((p) => tab === "playlists" || p.format === "podcast") : [];
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Channel content</h1>
      <div className={`${tabs} mt-4`}>
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "videos" ? "/studio/content" : `/studio/content?tab=${key}`} className={tabStyle(tab === key)}>
            {label}
          </Link>
        ))}
      </div>
      {collabs.length > 0 && <CollabShelf videos={collabs} />}
      {q && <p className="py-3 text-sm text-muted">Showing results for &quot;{q}&quot;</p>}
      {tab === "videos" || tab === "shorts" || tab === "live" ? (
        <Videos tab={tab} q={q} channelId={me.channel.id} />
      ) : (
        <div className="overflow-x-auto">
          {tab === "promotions" ? (
            <Promotions channel={me.channel} promote={typeof params.promote === "string" ? params.promote : undefined} />
          ) : tab === "posts" ? (
            <PostTable posts={posts} handle={me.channel.handle} />
          ) : (
            <PlaylistTable playlists={playlists} podcasts={tab === "podcasts"} />
          )}
        </div>
      )}
    </div>
  );
}

export default function StudioContent({ searchParams }: PageProps<"/studio/content">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
