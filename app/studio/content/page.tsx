import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import CollabTable, { CollabShelf } from "@/components/studio/CollabTable";
import ContentTable from "@/components/studio/ContentTable";
import NoChannel from "@/components/studio/NoChannel";
import PlaylistTable from "@/components/studio/PlaylistTable";
import PostTable from "@/components/studio/PostTable";
import PromotionsTable from "@/components/studio/PromotionsTable";
import { collabVideos } from "@/lib/collabs";
import { channelPosts } from "@/lib/posts";
import { averageCosts, channelPromotions, promotableVideos } from "@/lib/promotions";
import { viewer } from "@/lib/session";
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

async function Content({ searchParams }: { searchParams: PageProps<"/studio/content">["searchParams"] }) {
  const [me, params] = await Promise.all([viewer(), searchParams]);
  if (!me?.channel) return <NoChannel />;
  if (params.tab === "collaborations") {
    return (
      <div className="px-8 pt-6 pb-10">
        <div className="mb-4 flex items-center gap-2">
          <Link href="/studio/content" aria-label="Back to channel content" className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="back" />
          </Link>
          <h1 className="text-[25px] font-medium">Collaborations</h1>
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
  const videos = lists || tab === "posts" || tab === "promotions" ? [] : (await studioVideos(me.channel.id, tab)).filter((v) => !q || v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
  const collabs = tab === "videos" && !q ? await collabVideos(me.channel.id) : [];
  const playlists = lists ? (await studioPlaylists(me.id)).filter((p) => tab === "playlists" || p.format === "podcast") : [];
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Channel content</h1>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "videos" ? "/studio/content" : `/studio/content?tab=${key}`} className={`flex h-12 shrink-0 items-center border-b-[3px] px-6 text-[15px] ${tab === key ? "border-[#cc0000] font-medium" : "border-transparent text-muted hover:text-text"}`}>
            {label}
          </Link>
        ))}
      </div>
      {collabs.length > 0 && <CollabShelf videos={collabs} />}
      {q && <p className="py-3 text-[13px] text-muted">Showing results for &quot;{q}&quot;</p>}
      <div className="overflow-x-auto">
        {tab === "promotions" ? (
          <Promotions channel={me.channel} promote={typeof params.promote === "string" ? params.promote : undefined} />
        ) : tab === "posts" ? (
          <PostTable posts={posts} handle={me.channel.handle} />
        ) : lists ? (
          <PlaylistTable playlists={playlists} podcasts={tab === "podcasts"} />
        ) : (
          <ContentTable key={tab} videos={videos} now={await requestTime()} live={tab === "live"} partner={await isPartner(me.channel.id)} />
        )}
      </div>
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
