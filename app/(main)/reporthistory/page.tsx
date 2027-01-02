import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageSuspense from "@/components/PageSuspense";
import VideoListItem from "@/components/video/VideoListItem";
import { formatDate } from "@/lib/format";
import { reportedVideos } from "@/lib/reports";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Report history" };

async function History() {
  const me = await viewer();
  if (!me) redirect("/signin?next=/reporthistory");
  const [videos, now] = await Promise.all([reportedVideos(me.id), requestTime()]);
  return (
    <div className="mx-auto max-w-[1096px] px-6 pb-10">
      <h1 className="pt-6 pb-4 text-4xl leading-[50px] font-bold">Report history</h1>
      <div className="max-w-[860px] space-y-3 text-sm leading-5 text-muted">
        <p>
          Thanks for reporting. Any member of the YouTube community can flag content they feel is inappropriate. Reporting content is anonymous, so other users
          can&apos;t tell who made the report.
        </p>
        <p>
          When something is reported, it&apos;s not automatically taken down. Reported content is reviewed along these guidelines: content that violates our
          Community Guidelines is removed from the site, and content that may not be appropriate for younger audiences may be age-restricted.
        </p>
      </div>
      <h2 className="mt-8 mb-4 text-xl leading-7 font-bold">Videos you&apos;ve reported</h2>
      {videos.length ? (
        <div className="space-y-4">
          {videos.map((v) => (
            <VideoListItem key={`${v.id}-${v.reportedAt}`} video={v} now={now} signedIn description={`Reported on ${formatDate(v.reportedAt)} · ${v.reason}`} thumbClass="w-[246px] max-w-[40%]" />
          ))}
        </div>
      ) : (
        <p className="py-10 text-sm text-muted">You haven&apos;t reported any videos.</p>
      )}
    </div>
  );
}

export default function ReportHistory() {
  return (
    <PageSuspense>
      <History />
    </PageSuspense>
  );
}
