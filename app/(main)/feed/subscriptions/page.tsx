import type { Metadata } from "next";
import Link from "next/link";
import HomeGrid from "@/components/home/HomeGrid";
import ShortsShelf from "@/components/home/ShortsShelf";
import NoSubscriptions from "@/components/NoSubscriptions";
import PageSuspense from "@/components/PageSuspense";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { viewer } from "@/lib/session";
import { subscriptionFeed } from "@/lib/subscriptions";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Subscriptions" };

async function Feed() {
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  if (!me) return <SignedOutPrompt icon="subscriptions" title="Don't miss new videos" text="Sign in to see updates from your favorite YouTube channels" next="/feed/subscriptions" />;
  const [videos, shorts] = await Promise.all([subscriptionFeed(me.id), subscriptionFeed(me.id, { shorts: true, limit: 12 })]);
  if (!videos.length && !shorts.length) return <NoSubscriptions />;
  return (
    <div className="px-6 pb-10">
      <div className="flex items-center justify-between py-5">
        <h1 className="text-xl font-bold">Latest</h1>
        <Link href="/feed/channels" className="flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
          Manage
        </Link>
      </div>
      <HomeGrid
        shelfAfterRows={1}
        items={videos.map((v) => (
          <VideoCard key={v.id} video={v} now={now} signedIn />
        ))}
        shelf={shorts.length ? <ShortsShelf items={shorts.map((v) => <ShortsCard key={v.id} video={v} signedIn />)} /> : undefined}
      />
    </div>
  );
}

export default function Subscriptions() {
  return (
    <PageSuspense>
      <Feed />
    </PageSuspense>
  );
}
