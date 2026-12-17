import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { getClip } from "@/lib/clips";
import { viewer } from "@/lib/session";
import WatchView, { Unavailable, WatchSkeleton } from "../../watch/WatchView";

export async function generateMetadata({ params }: PageProps<"/clip/[id]">): Promise<Metadata> {
  const { id } = await params;
  const clip = await getClip(id, (await viewer())?.id);
  return { title: clip ? clip.title : "YouTube" };
}

async function Clip({ params }: { params: PageProps<"/clip/[id]">["params"] }) {
  const [{ id }, me, jar] = await Promise.all([params, viewer(), cookies()]);
  const clip = await getClip(id, me?.id);
  if (!clip) return <Unavailable wide={jar.get("wide")?.value === "1"} reason="This clip isn't available anymore" />;
  return <WatchView id={clip.video.id} clip={clip} />;
}

export default function ClipPage({ params }: PageProps<"/clip/[id]">) {
  return (
    <Suspense fallback={<WatchSkeleton />}>
      <Clip params={params} />
    </Suspense>
  );
}
