import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Panel, Realtime, Sources } from "@/components/studio/AnalyticsParts";
import { LineChart } from "@/components/studio/Charts";
import MetricTabs from "@/components/studio/MetricTabs";
import { daily, realtime, retentionCurve, totals, trafficSources } from "@/lib/analytics";
import { analyticsVideo } from "@/lib/collabs";
import { formatDuration } from "@/lib/format";
import { viewer } from "@/lib/session";
import { ownedVideo } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Video analytics" };

const DAY = 86_400_000;
const shortDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

async function VideoAnalytics({ params }: { params: PageProps<"/studio/video/[id]/analytics">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, viewer(), requestTime()]);
  const own = me && (await ownedVideo(id, me.id));
  const v = own || (me?.channel && (await analyticsVideo(id, me.channel.id)));
  if (!v) return <p className="px-8 pt-10 text-[15px]">This video isn&apos;t available.</p>;
  const scope = { videoId: id };
  const [series, current, hours, sources, curve, lifetime] = await Promise.all([
    daily(scope, 28, now),
    totals(scope, now - 28 * DAY, now),
    realtime(scope, now),
    trafficSources(scope, now - 28 * DAY),
    retentionCurve(id),
    totals(scope, 0, now),
  ]);
  const duration = Number(v.duration);
  const avg = lifetime.views ? (lifetime.hours * 3600) / lifetime.views : 0;
  return (
    <div className="px-8 pt-6 pb-10">
      <p className="text-[13px] text-muted">
        <Link href={own ? "/studio/content" : "/studio/content?tab=collaborations"} className="hover:underline">
          {own ? "Channel content" : "Collaborations"}
        </Link>{" "}
        › Video analytics
      </p>
      <h1 className="mt-1 line-clamp-1 text-[25px] font-medium">{v.title as string}</h1>
      <h2 className="mt-8 text-center text-[28px]">
        {own ? "Your" : "This"} video has gotten {Number(v.views).toLocaleString("en-US")} view{Number(v.views) === 1 ? "" : "s"} since it was published
      </h2>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel>
            <MetricTabs
              labels={series.labels.map(shortDate)}
              metrics={[
                { key: "views", label: "Views", total: current.views.toLocaleString("en-US"), change: null, values: series.views },
                { key: "hours", label: "Watch time (hours)", total: current.hours.toFixed(1), change: null, values: series.hours },
              ]}
            />
          </Panel>
          <Panel title="Audience retention">
            <div className="px-6 pb-5">
              <p className="text-[13px] text-muted">
                Average view duration <span className="text-text">{formatDuration(avg)}</span>
                {duration > 0 && ` (${Math.round((avg / duration) * 100)}%)`}
              </p>
              {curve ? (
                <div className="mt-4">
                  <LineChart values={curve} labels={curve.map((_, i) => formatDuration((i / 99) * duration))} percent />
                </div>
              ) : (
                <p className="py-10 text-center text-[13px] text-muted">Not enough views to show audience retention yet</p>
              )}
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Realtime subscribers={null} hours={hours} />
          <Sources rows={sources} />
        </div>
      </div>
    </div>
  );
}

export default function VideoAnalyticsPage({ params }: PageProps<"/studio/video/[id]/analytics">) {
  return (
    <Suspense>
      <VideoAnalytics params={params} />
    </Suspense>
  );
}
