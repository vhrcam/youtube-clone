import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

export const metadata: Metadata = { title: "Movies & TV" };

async function Content({ searchParams }: { searchParams: PageProps<"/feed/storefront">["searchParams"] }) {
  const { shelf, tab } = await searchParams;
  return <ExploreView d={destination("movies")} tab={tab === "purchased" ? tab : null} shelf={typeof shelf === "string" ? shelf : null} />;
}

export default function Storefront({ searchParams }: PageProps<"/feed/storefront">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
