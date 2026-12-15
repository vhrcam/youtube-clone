import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/explore";

export default function Storefront() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreView d={destination("movies")} tab={null} />
    </Suspense>
  );
}
