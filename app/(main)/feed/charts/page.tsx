import type { Metadata } from "next";
import Shelf from "@/components/channel/Shelf";
import ChartCard from "@/components/explore/ChartCard";
import ChartsHeader, { chartsWidth } from "@/components/explore/ChartsHeader";
import PageSuspense from "@/components/PageSuspense";
import PlaylistCard from "@/components/video/PlaylistCard";
import { musicCharts } from "@/lib/charts";
import { formatPlaylists } from "@/lib/explore";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Charts" };

async function Charts() {
  const now = await requestTime();
  const me = await viewer();
  const [charts, podcasts] = await Promise.all([musicCharts(me?.id ?? null), formatPlaylists("podcast", { sort: "popular", now })]);
  const sections = [
    { title: "Daily charts", items: charts.filter((c) => c.period === "daily").map((c) => <ChartCard key={c.id} chart={c} />) },
    { title: "Weekly charts", items: charts.filter((c) => c.period === "weekly").map((c) => <ChartCard key={c.id} chart={c} />) },
    { title: "Weekly top podcast shows", items: podcasts.map((p) => <PlaylistCard key={p.id} playlist={p} showOwner unit="episode" square />) },
  ].filter((s) => s.items.length);
  if (!sections.length)
    return (
      <div className={`${chartsWidth} py-16 text-center`}>
        <p className="text-xl">No charts yet</p>
        <p className="mt-2 text-sm text-muted">Charts fill in as music videos and podcasts get views.</p>
      </div>
    );
  return (
    <div className={`${chartsWidth} pb-10`}>
      {sections.map((s) => (
        <Shelf key={s.title} title={s.title} itemClass="w-[214px] pr-1!" items={s.items} />
      ))}
    </div>
  );
}

export default function ChartsPage() {
  return (
    <>
      <ChartsHeader active="/feed/charts" />
      <PageSuspense fallback={<div className={`${chartsWidth} pt-6`}><div className="h-56 rounded-lg bg-skeleton" /></div>}>
        <Charts />
      </PageSuspense>
    </>
  );
}
