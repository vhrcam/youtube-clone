"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { saveVideoAds } from "@/lib/actions/monetization";
import type { VideoAds } from "@/lib/adBreaks";
import { adState, MID_ROLL_SECONDS } from "@/lib/adTypes";
import { formatMoney } from "@/lib/supers";
import AdBreaksEditor from "./AdBreaksEditor";
import { AdsPick, AdsStatus, MidRolls, RatingForm, RatingResult } from "./Monetization";

const card = "rounded-lg border border-studio-border bg-studio-card px-6 py-5";

export default function MonetizationForm({
  video,
  initial,
  earned,
}: {
  video: { id: string; duration: number; hls: string; isShort: boolean; ageRestricted: boolean };
  initial: VideoAds;
  earned: { revenue: number; rpm: number; impressions: number; cpm: number } | null;
}) {
  const router = useRouter();
  const [ads, setAds] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(false);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(ads) !== JSON.stringify(initial);
  const long = !video.isShort && video.duration >= MID_ROLL_SECONDS;
  const breaks = ads.auto && !ads.breaks.length ? null : ads.breaks.length;

  const save = (next: VideoAds) =>
    start(async () => {
      const { error } = await saveVideoAds(video.id, next);
      if (error) return toast(error);
      setEditing(false);
      setRating(false);
      toast("Changes saved");
      router.refresh();
    });

  const facts: [string, string][] = !earned ? [] : [
    ["Estimated revenue", formatMoney(earned.revenue)],
    ["RPM", formatMoney(earned.rpm)],
    ...(video.isShort ? [] : ([["Ad impressions", earned.impressions.toLocaleString("en-US")], ["CPM", formatMoney(earned.cpm)]] as [string, string][])),
  ];

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[25px] font-medium">Video monetization</h1>
        <div className="flex gap-2">
          <button disabled={!dirty} onClick={() => setAds(initial)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
            Undo changes
          </button>
          <button disabled={!dirty || pending} onClick={() => save(ads)} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f]">
            Save
          </button>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-6 xl:flex-row">
        <div className="min-w-0 flex-1 space-y-6">
          <section className={card}>
            <div className="max-w-[360px]">
              <AdsPick on={ads.on} onChange={(on) => setAds({ ...ads, on })} />
            </div>
            <p className="mt-3 text-[13px] text-muted">
              {!ads.on ? "This video won't show ads or earn money from them." : video.isShort ? "This Short earns a share of the ads shown between videos in the Shorts feed." : "Ads can play before your video. You earn 55% of what advertisers pay."}
            </p>
          </section>
          {ads.on && !video.isShort && (
            <section className={card}>
              <h2 className="text-[17px] font-medium">Location of ads in video</h2>
              <div className="mt-4">
                <MidRolls ads={ads} duration={video.duration} onChange={setAds} />
              </div>
              {long && (ads.auto || ads.breaks.length > 0) && (
                <div className="mt-4 flex items-center gap-4 border-t border-studio-border pt-4">
                  <p className="flex-1 text-[13px] text-muted">
                    {breaks == null ? "Ad breaks will be placed when you save" : `${breaks} ad break${breaks === 1 ? "" : "s"}, placed ${ads.auto ? "automatically" : "by you"}`}
                  </p>
                  <button onClick={() => setEditing(true)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                    Review placements
                  </button>
                </div>
              )}
            </section>
          )}
          {ads.on && (
            <section className={card}>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[17px] font-medium">Ad suitability</h2>
                {!rating && (
                  <button onClick={() => setRating(true)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                    {ads.rating ? "Change rating" : "Rate video"}
                  </button>
                )}
              </div>
              <div className="mt-3 space-y-5">
                <RatingResult rating={ads.rating} ageRestricted={video.ageRestricted} />
                {rating && <RatingForm value={ads.rating} onChange={(value) => setAds({ ...ads, rating: value })} />}
              </div>
            </section>
          )}
        </div>
        <aside className="w-full shrink-0 xl:w-[320px]">
          <section className={card}>
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-medium">{earned ? "Last 28 days" : "Status"}</h2>
              <span className="text-[13px]">
                <AdsStatus state={adState(initial.on, initial.rating, video.ageRestricted)} />
              </span>
            </div>
            <dl className="mt-3 divide-y divide-studio-border text-[13px]">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between py-2.5">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {earned && (
              <Link href="/studio/analytics?tab=revenue" className="mt-2 -ml-2 inline-flex h-9 items-center rounded-sm px-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                See channel revenue
              </Link>
            )}
          </section>
        </aside>
      </div>
      {editing && (
        <AdBreaksEditor
          videoId={video.id}
          duration={video.duration}
          hls={video.hls}
          initial={initial.auto === ads.auto && !ads.breaks.length ? initial : ads}
          saving={pending}
          onSave={(placement) => save({ ...ads, ...placement })}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
