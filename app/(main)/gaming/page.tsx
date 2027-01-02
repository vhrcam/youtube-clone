import type { Metadata } from "next";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import PageSuspense from "@/components/PageSuspense";
import { destination } from "@/lib/destinations";

export const metadata: Metadata = { title: "Gaming" };

async function Content({ searchParams }: { searchParams: PageProps<"/gaming">["searchParams"] }) {
  const { shelf } = await searchParams;
  return <ExploreView d={destination("gaming")} tab={null} shelf={typeof shelf === "string" ? shelf : null} />;
}

export default function Gaming({ searchParams }: PageProps<"/gaming">) {
  return (
    <PageSuspense fallback={<ExploreSkeleton />}>
      <Content searchParams={searchParams} />
    </PageSuspense>
  );
}
