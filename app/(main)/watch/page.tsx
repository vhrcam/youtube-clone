import type { Metadata } from "next";
import { Suspense } from "react";
import { viewer } from "@/lib/session";
import { getVideo } from "@/lib/videos";
import WatchView, { WatchSkeleton } from "./WatchView";

export async function generateMetadata({ searchParams }: PageProps<"/watch">): Promise<Metadata> {
  const { v } = await searchParams;
  const video = typeof v === "string" ? await getVideo(v, (await viewer())?.id) : null;
  return { title: video?.status === "ready" ? video.title : "YouTube" };
}

async function Watch({ searchParams }: { searchParams: PageProps<"/watch">["searchParams"] }) {
  const params = await searchParams;
  return <WatchView id={typeof params.v === "string" ? params.v : ""} t={params.t} list={typeof params.list === "string" ? params.list : undefined} index={params.index} />;
}

export default function WatchPage({ searchParams }: PageProps<"/watch">) {
  return (
    <Suspense fallback={<WatchSkeleton />}>
      <Watch searchParams={searchParams} />
    </Suspense>
  );
}
