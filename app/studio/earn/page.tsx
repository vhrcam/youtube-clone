import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { ApplyButton, NotifyButton } from "@/components/studio/EarnActions";
import NoChannel from "@/components/studio/NoChannel";
import { formatCount } from "@/lib/format";
import { viewer } from "@/lib/session";
import { productCount } from "@/lib/shopping";
import { earnProgress, eligible, type EarnProgress, TIERS } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel monetization" };

const card = "rounded-lg border border-studio-border bg-studio-card";

function Ring({ value, goal }: { value: number; goal: number }) {
  const done = value >= goal;
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-14 shrink-0">
      <svg viewBox="0 0 56 56" className="size-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" className="stroke-black/10 dark:stroke-white/15" />
        {value > 0 && <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" strokeLinecap="round" stroke="currentColor" className="text-blue" strokeDasharray={`${c * Math.min(1, value / goal)} ${c}`} />}
      </svg>
      {done && <Icon name="check" className="absolute inset-0 m-auto text-blue" />}
    </div>
  );
}

function Goal({ value, goal, label, window, hours }: { value: number; goal: number; label: string; window?: string; hours?: boolean }) {
  const shown = hours ? (value < 10 ? value.toFixed(1) : formatCount(Math.floor(value))) : formatCount(value);
  return (
    <div className="flex min-w-[190px] flex-1 items-center gap-4">
      <Ring value={value} goal={goal} />
      <div>
        <p className="text-[15px]">
          <span className="text-xl font-medium">{shown}</span>
          <span className="text-muted"> / {formatCount(goal)}</span>
        </p>
        <p className="text-[13px]">{label}</p>
        {window && <p className="text-xs text-muted">{window}</p>}
      </div>
    </div>
  );
}

function Or() {
  return <span className="self-center px-1 text-xs font-medium text-muted uppercase">or</span>;
}

function Benefit({ icon, title, text, locked }: { icon: React.ComponentProps<typeof Icon>["name"]; title: string; text: string; locked: boolean }) {
  return (
    <li className="flex gap-4 py-3">
      <Icon name={icon} className="shrink-0 text-muted" />
      <div className="flex-1">
        <p className="text-[15px]">{title}</p>
        <p className="text-[13px] text-muted">{text}</p>
      </div>
      {locked && <Icon name="lock" size={20} className="shrink-0 text-muted" />}
    </li>
  );
}

function Tier({ p, tier, title, text, children }: { p: EarnProgress; tier: keyof typeof TIERS; title: string; text: string; children: React.ReactNode }) {
  const t = TIERS[tier];
  const ok = eligible(p, tier);
  return (
    <section className={`${card} px-6 py-5`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium">{title}</h2>
          <p className="mt-1 text-[13px] text-muted">{text}</p>
        </div>
        {ok && <span className="flex h-6 shrink-0 items-center gap-1 rounded-full bg-blue/10 px-2 text-xs font-medium text-blue"><Icon name="check" size={16} />Eligible</span>}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-5">
        <Goal value={p.subscribers} goal={t.subscribers} label="Subscribers" />
        {t.uploads > 0 && <Goal value={p.uploads90} goal={t.uploads} label="Public uploads" window="Last 90 days" />}
        <Goal value={p.watchHours365} goal={t.watchHours} label="Public watch hours" window="Last 365 days" hours />
        <Or />
        <Goal value={p.shortsViews90} goal={t.shortsViews} label="Public Shorts views" window="Last 90 days" />
      </div>
      <ul className="mt-5 divide-y divide-studio-border border-t border-studio-border">{children}</ul>
    </section>
  );
}

function Partner({ products }: { products: number }) {
  const ways: [React.ComponentProps<typeof Icon>["name"], string, string, boolean][] = [
    ["yourVideos", "Watch Page ads", "Earn from ads shown before, during and after your videos", true],
    ["shorts", "Shorts Feed ads", "Earn from ads shown between Shorts in the Shorts feed", true],
    ["purchases", "YouTube Premium", "Earn when Premium members watch your content", true],
    ["community", "Channel memberships", "Offer perks to viewers who join your channel", false],
    ["liked", "Supers", "Let viewers buy Super Chat, Super Stickers and Super Thanks", false],
    ["shopping", "Shopping", products ? `${products} product${products === 1 ? "" : "s"} in your store` : "Tag products in your videos and set up your store", products > 0],
  ];
  return (
    <>
      <section className={`${card} flex items-center gap-5 px-6 py-5`}>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-blue/10 text-blue">
          <Icon name="check" />
        </span>
        <div>
          <h2 className="text-xl font-medium">You&apos;re in the YouTube Partner Program</h2>
          <p className="mt-1 text-[13px] text-muted">Your channel can earn money from ads, YouTube Premium and fan funding.</p>
        </div>
      </section>
      <section className={`${card} px-6 py-5`}>
        <h2 className="text-xl font-medium">Ways to earn</h2>
        <ul className="mt-2 divide-y divide-studio-border">
          {ways.map(([icon, title, text, on]) => (
            <li key={title} className="flex items-center gap-4 py-3">
              <Icon name={icon} className="shrink-0 text-muted" />
              <div className="flex-1">
                <p className="text-[15px]">{title}</p>
                <p className="text-[13px] text-muted">{text}</p>
              </div>
              <span className={`text-[13px] ${on ? "font-medium" : "text-muted"}`}>{on ? "On" : "Not set up"}</span>
              {title === "Shopping" && (
                <Link href="/studio/shopping" className="ml-2 flex h-9 items-center rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                  {on ? "Manage" : "Set up"}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Review() {
  return (
    <section className={`${card} px-6 py-5`}>
      <h2 className="text-xl font-medium">We&apos;re reviewing your channel</h2>
      <p className="mt-1 text-[13px] text-muted">Reviewers check that your channel follows YouTube&apos;s policies and guidelines. This usually takes about a month.</p>
      <ol className="mt-4 divide-y divide-studio-border border-t border-studio-border">
        <li className="flex items-center gap-4 py-3">
          <Icon name="check" className="text-blue" />
          <span className="flex-1 text-[15px]">Review base terms</span>
          <span className="text-[13px] text-muted">Accepted</span>
        </li>
        <li className="flex items-center gap-4 py-3">
          <Icon name="scheduled" className="text-muted" />
          <span className="flex-1 text-[15px]">Get reviewed</span>
          <span className="text-[13px] text-muted">In progress</span>
        </li>
      </ol>
    </section>
  );
}

async function Earn() {
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  if (!me?.channel) return <NoChannel />;
  const p = await earnProgress(me.channel.id, now);
  const fan = eligible(p, "fan");
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Earn</h1>
      <div className="mt-6 flex max-w-[1040px] flex-col gap-6">
        {p.status === "partner" ? (
          <Partner products={await productCount(me.channel.id)} />
        ) : (
          <>
            {p.status === "review" ? (
              <Review />
            ) : (
              <section className={`${card} flex flex-wrap items-center justify-between gap-4 px-6 py-5`}>
                <div className="max-w-[620px]">
                  <h2 className="text-[22px] font-medium">Join YouTube Partner Program</h2>
                  <p className="mt-1 text-[13px] text-muted">
                    {fan
                      ? "Your channel meets the requirements. Apply to start earning from fan funding and Shopping."
                      : "Reach the goals below to apply. You'll get access to more resources and features, like fan funding, Shopping and ads revenue sharing."}
                  </p>
                </div>
                {fan ? <ApplyButton /> : <NotifyButton on={p.status === "notify"} />}
              </section>
            )}
            <Tier p={p} tier="fan" title="Fan funding and Shopping" text="Let fans support you and earn from products you feature">
              <Benefit icon="community" title="Channel memberships" text="Offer perks to viewers who join your channel for a monthly fee" locked={!fan} />
              <Benefit icon="liked" title="Supers" text="Super Chat, Super Stickers and Super Thanks" locked={!fan} />
              <Benefit icon="shopping" title="YouTube Shopping" text="Feature products from your store or other brands" locked={!fan} />
            </Tier>
            <Tier p={p} tier="ads" title="Ads revenue sharing" text="Earn a share of the money from ads and YouTube Premium">
              <Benefit icon="yourVideos" title="Watch Page ads" text="Ads before, during and after your videos" locked />
              <Benefit icon="shorts" title="Shorts Feed ads" text="Ads shown between Shorts in the Shorts feed" locked />
              <Benefit icon="purchases" title="YouTube Premium" text="A share of Premium members' subscription fees" locked />
            </Tier>
          </>
        )}
      </div>
    </div>
  );
}

export default function StudioEarn() {
  return (
    <Suspense>
      <Earn />
    </Suspense>
  );
}
