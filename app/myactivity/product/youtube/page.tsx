import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ActivityList from "@/components/history/ActivityList";
import { ActivityHeading, Spinner } from "@/components/history/activity";
import HistoryTools from "@/components/history/HistoryTools";
import PageSuspense from "@/components/PageSuspense";
import { searchHistoryPaused, youtubeActivity } from "@/lib/history";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "YouTube History" };

async function YouTubeHistory({ searchParams }: { searchParams: PageProps<"/myactivity/product/youtube">["searchParams"] }) {
  const [params, me] = await Promise.all([searchParams, viewer()]);
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 200) : "";
  if (!me) redirect(`/signin?next=${encodeURIComponent(`/myactivity/product/youtube${query ? `?q=${encodeURIComponent(query)}` : ""}`)}`);
  const now = await requestTime();
  const [page, searchPaused] = await Promise.all([youtubeActivity(me.id, { query, now }), searchHistoryPaused(me.id)]);
  return (
    <>
      <HistoryTools watch={!me.historyPaused} search={!searchPaused} query={query} />
      <ActivityList key={`${query}:${now}`} kind="youtube" query={query} initial={page.items} next={page.next} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/myactivity/product/youtube">) {
  return (
    <div className="mx-auto max-w-[720px]">
      <ActivityHeading title="YouTube History" />
      <PageSuspense fallback={<Spinner />}>
        <YouTubeHistory searchParams={searchParams} />
      </PageSuspense>
    </div>
  );
}
