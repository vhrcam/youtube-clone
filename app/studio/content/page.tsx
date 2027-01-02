import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import CollabTable, { CollabShelf } from "@/components/studio/CollabTable";
import ContentTable from "@/components/studio/ContentTable";
import NoAccess from "@/components/studio/NoAccess";
import PlaylistTable from "@/components/studio/playlists/PlaylistTable";
import PostTable from "@/components/studio/PostTable";
import PromotionsTable from "@/components/studio/PromotionsTable";
import { tab as tabStyle, tabs } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { collabVideos } from "@/lib/collabs";
import { locked } from "@/lib/features";
import { channelPosts } from "@/lib/posts";
import { averageCosts, channelPromotions, promotableVideos } from "@/lib/promotions";
import { earnings } from "@/lib/revenue";
import { isPartner, runsAds } from "@/lib/partner";
import { studioVideos } from "@/lib/studio";
import { studioPlaylists } from "@/lib/studioPlaylists";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel content" };

const TABS = [
  ["videos", "Videos"],
  ["shorts", "Shorts"],
  ["live", "Live"],
  ["posts", "Posts"],
  ["playlists", "Playlists"],
  ["podcasts", "Podcasts"],
  ["courses", "Courses"],
  ["promotions", "Promotions"],
] as const;

async function Promotions({ channel, promote }: { channel: { id: string; name: string; avatar: string | null }; promote?: string }) {
  if (promote && (await locked(channel.id, "promotions"))) redirect("/studio/content?tab=promotions&settings=advanced");
  const now = await requestTime();
  const [promotions, videos, costs] = await Promise.all([channelPromotions(channel.id, now), promotableVideos(channel.id), averageCosts(now)]);
  return <PromotionsTable key={promote} promotions={promotions} videos={videos} channel={{ name: channel.name, avatar: channel.avatar }} costs={costs} now={now} promote={promote} />;
}

async function Videos({ tab, q, channelId }: { tab: "videos" | "shorts" | "live"; q: string; channelId: string }) {
  const now = await requestTime();
  const [all, partner, ads, money] = await Promise.all([studioVideos(channelId, tab), isPartner(channelId), runsAds(channelId), access("revenue")]);
  const since = Math.min(now - 1, ...all.map((v) => Math.min(v.createdAt, v.publishedAt ?? now)));
  const earned = partner && money ? await earnings({ channelId }, since, now) : null;
  const videos = all.filter((v) => !q || v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
  return <ContentTable key={tab} videos={videos} now={now} live={tab === "live"} partner={partner} ads={ads} revenue={earned && Object.fromEntries(earned.map((v) => [v.id, v.revenue]))} />;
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
        <CollabTable videos={await collabVideos(me.channel.id)} />
      </div>
    );
  }
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? "videos";
  const format = tab === "podcasts" ? "podcast" : tab === "courses" ? "course" : null;
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";
  const posts = tab === "posts" ? (await channelPosts(me.channel.id, me.id, { limit: 100, view: "all" })).items : [];
  const collabs = tab === "videos" && !q ? await collabVideos(me.channel.id) : [];
  const playlists = format || tab === "playlists" ? (await studioPlaylists(me.ownerId)).filter((p) => !format || p.format === format) : [];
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
      ) : tab === "promotions" ? (
        <Promotions channel={me.channel} promote={typeof params.promote === "string" ? params.promote : undefined} />
      ) : tab === "posts" ? (
        <PostTable posts={posts} handle={me.channel.handle} />
      ) : (
        <PlaylistTable key={tab} playlists={playlists} format={format} />
      )}
    </div>
  );
}

export default function StudioContent({ searchParams }: PageProps<"/studio/content">) {
  return (
    <PageSuspense>
      <Content searchParams={searchParams} />
    </PageSuspense>
  );
}
