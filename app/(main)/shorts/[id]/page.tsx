import type { Metadata } from "next";
import { Suspense } from "react";
import ShortsPage, { ShortsSkeleton } from "@/components/shorts/ShortsPage";
import { BRAND } from "@/lib/brand";
import { viewer } from "@/lib/session";
import { videoTags } from "@/lib/share";
import { shortsStart } from "@/lib/shorts";
import { getVideo } from "@/lib/videos";

export async function generateMetadata({ params }: PageProps<"/shorts/[id]">): Promise<Metadata> {
  const { id } = await params;
  const viewerId = (await viewer())?.id ?? null;
  const [start, video] = await Promise.all([shortsStart(id, viewerId), getVideo(id, viewerId)]);
  return "short" in start && video ? videoTags(video, true) : { title: { absolute: BRAND } };
}

export default function ShortPage({ params }: PageProps<"/shorts/[id]">) {
  return (
    <Suspense fallback={<ShortsSkeleton />}>
      <ShortsPage id={params.then((p) => p.id)} />
    </Suspense>
  );
}
