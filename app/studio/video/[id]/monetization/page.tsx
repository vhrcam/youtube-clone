import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import { ReadOnly } from "@/components/studio/Access";
import MonetizationForm from "@/components/studio/MonetizationForm";
import NoAccess from "@/components/studio/NoAccess";
import { primary } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { videoAds } from "@/lib/adBreaks";
import { AGREEMENTS, videoEarns } from "@/lib/partnerTypes";
import { revenueOf } from "@/lib/revenue";
import { can } from "@/lib/roles";
import { studioVideo } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Video monetization" };

async function Monetization({ params }: { params: PageProps<"/studio/video/[id]/monetization">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const v = await studioVideo(id, "view");
  if (!v) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  if (!videoEarns(v)) {
    const partner = v.partner === "partner";
    return (
      <div className="px-8 pt-6">
        <h1 className="text-[32px] leading-10 font-bold">Video monetization</h1>
        <p className="mt-6 text-base">{partner ? `Accept the ${AGREEMENTS[v.is_short ? "shorts" : "watch"].name} to earn money from this video.` : "Join the YouTube Partner Program to earn money from ads on your videos."}</p>
        <Link href="/studio/earn" className={`${primary} mt-4`}>
          {partner ? "Go to Earn" : "See requirements"}
        </Link>
      </div>
    );
  }
  const ads = videoAds(v);
  return (
    <ReadOnly>
      <MonetizationForm
        key={JSON.stringify(ads)}
        video={{
          id,
          duration: Number(v.duration),
          isShort: Boolean(v.is_short),
          ageRestricted: Boolean(v.age_restricted),
        }}
        initial={ads}
        earned={can(me.role, "revenue") ? await revenueOf({ channelId: me.channel.id, entity: `video:${id}` }, now - 28 * 86_400_000, now) : null}
      />
    </ReadOnly>
  );
}

export default function VideoMonetization({ params }: PageProps<"/studio/video/[id]/monetization">) {
  return (
    <PageSuspense fallback={<h1 className="px-8 pt-6 text-[32px] leading-10 font-bold">Video monetization</h1>}>
      <Monetization params={params} />
    </PageSuspense>
  );
}
