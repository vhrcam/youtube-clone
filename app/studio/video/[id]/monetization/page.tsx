import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReadOnly } from "@/components/studio/Access";
import MonetizationForm from "@/components/studio/MonetizationForm";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { videoAds } from "@/lib/adBreaks";
import { videoRevenue } from "@/lib/revenue";
import { can } from "@/lib/roles";
import { studioVideo } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Video monetization" };

async function Monetization({ params }: { params: PageProps<"/studio/video/[id]/monetization">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const v = await studioVideo(id, "view");
  if (!v) return <p className="px-8 pt-10 text-[15px]">This video isn&apos;t available.</p>;
  if (v.partner !== "partner") {
    return (
      <div className="px-8 pt-6">
        <h1 className="text-[25px] font-medium">Video monetization</h1>
        <p className="mt-6 text-[15px]">Join the YouTube Partner Program to earn money from ads on your videos.</p>
        <Link href="/studio/earn" className="mt-4 inline-flex h-9 items-center rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase dark:text-[#0f0f0f]">
          See requirements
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
          hls: `/stream/${id}/master.m3u8${v.edited_at == null ? "" : `?v=${Number(v.edited_at).toString(36)}`}`,
          isShort: Boolean(v.is_short),
          ageRestricted: Boolean(v.age_restricted),
        }}
        initial={ads}
        earned={can(me.role, "revenue") ? await videoRevenue(id, now - 28 * 86_400_000, now) : null}
      />
    </ReadOnly>
  );
}

export default function VideoMonetization({ params }: PageProps<"/studio/video/[id]/monetization">) {
  return (
    <Suspense fallback={<h1 className="px-8 pt-6 text-[25px] font-medium">Video monetization</h1>}>
      <Monetization params={params} />
    </Suspense>
  );
}
