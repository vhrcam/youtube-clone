import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import Report from "@/components/studio/insights/Report";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { askedReport, filterOptions, getReport, recentMonths, savedReports, specialReport } from "@/lib/insights";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Advanced mode" };

type Props = PageProps<"/studio/analytics/advanced">;

async function Advanced({ searchParams }: Props) {
  const [me, now, params] = await Promise.all([access("view"), requestTime(), searchParams]);
  if (!me) return <NoAccess />;
  const { id, name, avatar } = me.channel;
  const { q, ...content } = await askedReport(id, me.ownerId, params);
  const [kind, entity] = q.entity.split(":");
  const [report, special, saved, options] = await Promise.all([q.special ? null : getReport(id, q, now), q.special && specialReport(id, q, q.special, now), savedReports(id), filterOptions(id)]);
  return (
    <Report
      q={q}
      channel={{ name, avatar }}
      back={kind === "video" || kind === "playlist" ? `/studio/${kind}/${entity}/analytics` : "/studio/analytics"}
      months={recentMonths(now)}
      {...content}
      options={options}
      saved={saved}
      report={report}
      special={special}
    />
  );
}

export default function AdvancedMode(props: Props) {
  return (
    <PageSuspense fallback={<div className="fixed inset-0 z-50 bg-studio-bg" />}>
      <Advanced {...props} />
    </PageSuspense>
  );
}
