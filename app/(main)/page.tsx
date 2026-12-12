import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import Chips from "@/components/home/Chips";
import HomeGrid from "@/components/home/HomeGrid";
import ShortsShelf from "@/components/home/ShortsShelf";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { hasHistory, HOME_CHIPS, homeFeed, shortsShelf } from "@/lib/feed";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

function EmptyHome({ paused }: { paused: boolean }) {
  return (
    <div className="mx-auto mt-6 max-w-[540px] px-6 text-center">
      <div className="rounded-xl bg-chip px-6 py-6">
        <h2 className="text-xl leading-7 font-bold">{paused ? "Your watch history is off" : "Try searching to get started"}</h2>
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
  const chip = typeof params.chip === "string" && HOME_CHIPS.includes(params.chip) ? params.chip : "All";
  const [videos, shorts] = await Promise.all([homeFeed(me?.id ?? null, chip, now), chip === "All" ? shortsShelf(me?.id ?? null, now) : []]);
  const signedIn = Boolean(me);
  return (
    <div className="px-6">
      <div className="sticky top-14 z-[100] -mx-6 bg-bg px-6 py-3">
        <Chips chips={HOME_CHIPS} active={chip} />
      </div>
      <div className="pt-3 pb-10">
        <HomeGrid
          items={videos.map((v) => (
            <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} />
          ))}
          shelf={shorts.length ? <ShortsShelf items={shorts.map((v) => <ShortsCard key={v.id} video={v} signedIn={signedIn} />)} /> : undefined}
        />
      </div>
    </div>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Feed searchParams={searchParams} />
    </Suspense>
  );
}
