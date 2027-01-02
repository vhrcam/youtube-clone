import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import ShortsPage, { ShortsSkeleton } from "@/components/shorts/ShortsPage";
import { BRAND } from "@/lib/brand";
import { viewer } from "@/lib/session";
import { videoTags } from "@/lib/share";
import { shortsStart } from "@/lib/shorts";
import { getVideo } from "@/lib/videos";

export async function generateMetadata({ params }: PageProps<"/shorts/[id]">): Promise<Metadata> {
  const { id } = await params;
  const me = await viewer();
  const [start, video] = await Promise.all([shortsStart(id, me), getVideo(id, me?.id)]);
  return start && "short" in start && video ? videoTags(video, true) : { title: { absolute: BRAND } };
}

export default function ShortPage({ params }: PageProps<"/shorts/[id]">) {
  return (
    <PageSuspense fallback={<ShortsSkeleton />}>
      <ShortsPage id={params.then((p) => p.id)} />
    </PageSuspense>
  );
}
