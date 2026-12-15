import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/destinations";

export default function Storefront() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreView d={destination("movies")} tab={null} />
    </Suspense>
  );
}
