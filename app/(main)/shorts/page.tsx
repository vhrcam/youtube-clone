import PageSuspense from "@/components/PageSuspense";
import ShortsPage, { ShortsSkeleton } from "@/components/shorts/ShortsPage";

export default function Shorts() {
  return (
    <PageSuspense fallback={<ShortsSkeleton />}>
      <ShortsPage id={Promise.resolve(null)} />
    </PageSuspense>
  );
}
