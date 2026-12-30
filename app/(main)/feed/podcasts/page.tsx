import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

export const metadata: Metadata = { title: "Podcasts" };

async function Content({ searchParams }: { searchParams: PageProps<"/feed/podcasts">["searchParams"] }) {
  const { shelf } = await searchParams;
  return <ExploreView d={destination("podcasts")} tab={null} shelf={typeof shelf === "string" ? shelf : null} />;
}

export default function Podcasts({ searchParams }: PageProps<"/feed/podcasts">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
