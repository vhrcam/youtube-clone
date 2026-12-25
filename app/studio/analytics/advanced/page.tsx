import type { Metadata } from "next";
import { Suspense } from "react";
import Report from "@/components/studio/insights/Report";
import NoChannel from "@/components/studio/NoChannel";
import { askedReport, filterOptions, getReport, savedReports, specialReport } from "@/lib/insights";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Advanced mode" };

type Props = PageProps<"/studio/analytics/advanced">;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

async function Advanced({ searchParams }: Props) {
  const [me, now, params] = await Promise.all([viewer(), requestTime(), searchParams]);
  if (!me?.channel) return <NoChannel />;
  const { id, name } = me.channel;
  const { q, videos, groups } = await askedReport(id, params);
  const [report, special, saved, options] = await Promise.all([q.special ? null : getReport(id, q, now), q.special && specialReport(id, q, q.special, now), savedReports(id), filterOptions(id)]);
  const today = new Date(now);
  return (
    <Report
      q={q}
      channel={name}
      back={q.entity.startsWith("video:") ? `/studio/video/${q.entity.slice(6)}/analytics` : "/studio/analytics"}
      months={[iso(today), ...[1, 2].map((n) => iso(new Date(today.getFullYear(), today.getMonth() - n, 1)))]}
      videos={videos}
      groups={groups}
      options={options}
      saved={saved}
      report={report}
      special={special}
    />
  );
}

export default function AdvancedMode(props: Props) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-studio-card" />}>
      <Advanced {...props} />
    </Suspense>
  );
}
