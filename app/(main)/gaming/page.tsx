import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

export default function Gaming() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreView d={destination("gaming")} tab={null} />
    </Suspense>
  );
}
