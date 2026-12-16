import { Suspense } from "react";
import ShortsPage, { ShortsSkeleton } from "@/components/shorts/ShortsPage";

export default function Shorts() {
  return (
    <Suspense fallback={<ShortsSkeleton />}>
      <ShortsPage id={Promise.resolve(null)} />
    </Suspense>
  );
}
