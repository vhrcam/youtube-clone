import { Suspense } from "react";
import ExploreView, { ExploreSkeleton } from "@/components/explore/ExploreView";
import { destination } from "@/lib/explore";

export default function Courses() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreView d={destination("courses")} tab={null} />
    </Suspense>
  );
}
