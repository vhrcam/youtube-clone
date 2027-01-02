import Link from "next/link";
import { cookies } from "next/headers";
import FeedAd from "@/components/ads/FeedAd";
import Chips from "@/components/home/Chips";
import HomeGrid from "@/components/home/HomeGrid";
import ShortsShelf from "@/components/home/ShortsShelf";
import PageSuspense from "@/components/PageSuspense";
import PostTile from "@/components/posts/PostTile";
import MixCard from "@/components/video/MixCard";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { feedAds } from "@/lib/ads";
import { hasHistory, homeChips, homeFeed, shortsShelf } from "@/lib/feed";
import { formatAgo } from "@/lib/format";
import { homeMixes } from "@/lib/mixes";
import { subscriptionPosts } from "@/lib/posts";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

function EmptyHome({ paused }: { paused: boolean }) {
  return (
    <div className="mx-auto mt-6 max-w-[748px] px-6 text-center">
      <div className="rounded-xl bg-white px-6 py-4 shadow-[0_8px_23px_rgba(0,0,0,0.2)] dark:bg-[#212121] dark:shadow-none">
        <h2 className="text-2xl leading-8 font-bold">{paused ? "Your watch history is off" : "Try searching to get started"}</h2>
        <p className="mt-2 text-sm leading-5 text-muted">
          {paused
            ? "You can change this setting at any time to get the latest videos tailored to you."
            : "Start watching videos to help us build a feed of videos you'll love."}
        </p>
        {paused && (
          <Link href="/feed/history" className="mt-4 inline-flex h-9 items-center rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
            Update setting
          </Link>
        )}
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="px-6 pt-[68px]">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i}>
            <div className="aspect-video rounded-xl bg-skeleton" />
            <div className="mt-3 flex gap-3">
              <div className="size-9 shrink-0 rounded-full bg-skeleton" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-11/12 rounded bg-skeleton" />
                <div className="h-5 w-2/3 rounded bg-skeleton" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function Feed({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const [params, me, jar] = await Promise.all([searchParams, viewer(), cookies()]);
  const now = await requestTime();
  if (me?.historyPaused) return <EmptyHome paused />;
  if (!(await hasHistory(me?.id ?? null, jar.get("vk")?.value ?? null))) return <EmptyHome paused={false} />;
  const mixes = await homeMixes(me?.id ?? null);
  const chips = await homeChips(me?.id ?? null, mixes.length > 0);
  const chip = typeof params.chip === "string" && chips.includes(params.chip) ? params.chip : "All";
  const [videos, shorts, posts, ads] = await Promise.all([
    chip === "Mixes" ? [] : homeFeed(me?.id ?? null, chip, now),
    chip === "All" ? shortsShelf(me?.id ?? null, now) : [],
    chip === "All" && me ? subscriptionPosts(me.id, 3) : [],
    chip === "All" ? feedAds("home", 2) : [],
  ]);
  const signedIn = Boolean(me);
  const items = videos.filter((v) => !ads.some((ad) => ad.videoId === v.id)).map((v) => <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} />);
  if (chip === "Mixes") items.push(...mixes.map((m) => <MixCard key={m.id} mix={m} />));
  else if (chip === "All") mixes.forEach((m, i) => items.splice(Math.min(items.length, [4, 11, 19][i]), 0, <MixCard key={m.id} mix={m} />));
  ads.forEach((ad, i) => items.splice(Math.min(items.length, i * 16), 0, <FeedAd key={ad.videoId + i} ad={ad} />));
  return (
    <div className="px-6">
      <div className="sticky top-14 z-[100] -mx-6 bg-bg px-6 py-3">
        <Chips chips={chips} active={chip} />
      </div>
      <div className="pt-3 pb-10">
        <HomeGrid
          items={items}
          shelf={shorts.length ? <ShortsShelf items={shorts.map((v) => <ShortsCard key={v.id} video={v} signedIn={signedIn} />)} /> : undefined}
          extra={
            posts.length
              ? {
                  afterRows: 4,
                  node: (
                    <section className="border-t border-divider pt-6">
                      <h2 className="mb-4 text-xl leading-7 font-bold">Latest YouTube posts</h2>
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(330px,1fr))] gap-4">
                        {posts.map((p) => (
                          <PostTile key={p.id} post={p} ago={formatAgo(p.createdAt, now)} />
                        ))}
                      </div>
                    </section>
                  ),
                }
              : undefined
          }
        />
      </div>
    </div>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <PageSuspense fallback={<HomeSkeleton />}>
      <Feed searchParams={searchParams} />
    </PageSuspense>
  );
}
