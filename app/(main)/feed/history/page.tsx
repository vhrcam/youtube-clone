import type { Metadata } from "next";
import HistoryList from "@/components/history/HistoryList";
import HistorySide from "@/components/history/HistorySide";
import Chips from "@/components/home/Chips";
import PageSuspense from "@/components/PageSuspense";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { HISTORY_CHIPS, historyPage } from "@/lib/history";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Watch history" };

function Skeleton() {
  return (
    <div className="mx-auto max-w-[1070px] px-6">
      <div className="mt-6 mb-4 h-[50px] w-72 rounded bg-skeleton" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="mb-4 flex gap-4">
          <div className="aspect-video w-[246px] shrink-0 rounded-xl bg-skeleton" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-3/4 rounded bg-skeleton" />
            <div className="h-4 w-1/3 rounded bg-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

async function History({ searchParams }: { searchParams: PageProps<"/feed/history">["searchParams"] }) {
  const [params, me] = await Promise.all([searchParams, viewer()]);
  if (!me) return <SignedOutPrompt icon="history" title="Keep track of what you watch" text="Watch history isn't viewable when signed out." next="/feed/history" />;
  const now = await requestTime();
  const query = typeof params.query === "string" ? params.query.trim().slice(0, 200) : "";
  const chip = HISTORY_CHIPS.find((c) => c === params.chip) ?? "All";
  const page = await historyPage(me.id, { query, type: chip, now });
  return (
    <div className="mx-auto flex max-w-[1070px] flex-col-reverse min-[1000px]:flex-row min-[1600px]:max-w-[1284px]">
      <div className="min-w-0 flex-1 px-6">
        <h1 className="pt-6 pb-4 text-4xl leading-[50px] font-bold">Watch history</h1>
        {(chip !== "All" || page.items.length > 0) && (
          <div className="pb-4">
            <Chips chips={HISTORY_CHIPS} active={chip} />
          </div>
        )}
        <HistoryList key={`${query}:${now}`} query={query} type={chip} initial={page.items} next={page.next} />
      </div>
      <aside className="px-6 pt-4 min-[1000px]:sticky min-[1000px]:top-14 min-[1000px]:w-[441px] min-[1000px]:shrink-0 min-[1000px]:self-start min-[1000px]:px-7 min-[1000px]:pt-2">
        <HistorySide paused={me.historyPaused} query={query} account={{ name: me.name, email: me.email }} />
      </aside>
    </div>
  );
}

export default function HistoryPage({ searchParams }: PageProps<"/feed/history">) {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <History searchParams={searchParams} />
    </PageSuspense>
  );
}
