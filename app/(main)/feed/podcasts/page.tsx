import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

export default function Podcasts() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreView d={destination("podcasts")} tab={null} />
    </Suspense>
  );
}
