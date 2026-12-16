import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

async function Content({ searchParams }: { searchParams: PageProps<"/gaming">["searchParams"] }) {
  const { shelf } = await searchParams;
  return <ExploreView d={destination("gaming")} tab={null} shelf={typeof shelf === "string" ? shelf : null} />;
}

export default function Gaming({ searchParams }: PageProps<"/gaming">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
