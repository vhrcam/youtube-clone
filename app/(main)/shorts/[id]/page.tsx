import type { Metadata } from "next";
import { Suspense } from "react";
import ShortsPage, { ShortsSkeleton } from "@/components/shorts/ShortsPage";
import { BRAND } from "@/lib/brand";
import { viewer } from "@/lib/session";
import { shortsStart } from "@/lib/shorts";

export async function generateMetadata({ params }: PageProps<"/shorts/[id]">): Promise<Metadata> {
  const { id } = await params;
  const start = await shortsStart(id, (await viewer())?.id ?? null);
  return { title: "short" in start ? start.short.title : { absolute: BRAND } };
}

export default function ShortPage({ params }: PageProps<"/shorts/[id]">) {
  return (
    <Suspense fallback={<ShortsSkeleton />}>
      <ShortsPage id={params.then((p) => p.id)} />
    </Suspense>
  );
}
