import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

export const metadata: Metadata = { title: "Courses" };

async function Content({ searchParams }: { searchParams: PageProps<"/feed/courses_destination">["searchParams"] }) {
  const { shelf } = await searchParams;
  return <ExploreView d={destination("courses")} tab={null} shelf={typeof shelf === "string" ? shelf : null} />;
}

export default function Courses({ searchParams }: PageProps<"/feed/courses_destination">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
