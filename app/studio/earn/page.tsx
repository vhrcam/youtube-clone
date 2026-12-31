import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { Only, ReadOnly } from "@/components/studio/Access";
import { ApplyButton, NotifyButton } from "@/components/studio/EarnActions";
import EarnTabs, { type EarnTab } from "@/components/studio/EarnTabs";
import MembershipsTab from "@/components/studio/MembershipsTab";
import SupersTab from "@/components/studio/SupersTab";
import NoAccess from "@/components/studio/NoAccess";
import { card, secondary } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { readFilters } from "@/lib/commentFilters";
import { run } from "@/lib/db";
import { formatCount } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { channelBadges, channelEmoji, channelLevels, channelMembers, emojiSlots, joinedOn, memberStats } from "@/lib/memberships";
import { channelSupers } from "@/lib/purchases";
import { channelRevenue } from "@/lib/revenue";
import { productCount } from "@/lib/shopping";
import { earnProgress, eligible, type EarnProgress, introChoices, TIERS } from "@/lib/studio";
import { studioComments } from "@/lib/studioComments";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";
import { thumbnailUrl } from "@/lib/videos";

export const metadata: Metadata = { title: "Channel monetization" };

function Ring({ value, goal }: { value: number; goal: number }) {
  const done = value >= goal;
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-14 shrink-0">
      <svg viewBox="0 0 56 56" className="size-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" className="stroke-black/10 dark:stroke-white/15" />
        {value > 0 && <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" strokeLinecap="round" stroke="currentColor" strokeDasharray={`${c * Math.min(1, value / goal)} ${c}`} />}
      </svg>
      {done && <Icon name="check" className="absolute inset-0 m-auto" />}
    </div>
  );
}

function Goal({ value, goal, label, window, hours }: { value: number; goal: number; label: string; window?: string; hours?: boolean }) {
  const shown = hours ? (value < 10 ? value.toFixed(1) : formatCount(Math.floor(value))) : formatCount(value);
  return (
    <div className="flex min-w-[190px] flex-1 items-center gap-4">
      <Ring value={value} goal={goal} />
      <div>
        <p className="text-base">
          <span className="text-2xl font-bold">{shown}</span>
          <span className="text-muted"> / {formatCount(goal)}</span>
        </p>
        <p className="text-sm">{label}</p>
        {window && <p className="text-xs text-muted">{window}</p>}
      </div>
    </div>
  );
}

function Or() {
  return <span className="self-center px-1 text-sm text-muted">or</span>;
}

function Benefit({ icon, title, text, locked }: { icon: React.ComponentProps<typeof Icon>["name"]; title: string; text: string; locked: boolean }) {
  return (
    <li className="flex gap-4 py-3">
      <Icon name={icon} className="shrink-0 text-muted" />
      <div className="flex-1">
        <p className="text-base">{title}</p>
        <p className="text-sm text-muted">{text}</p>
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
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{text}</p>
        </div>
        {ok && <span className="flex h-6 shrink-0 items-center gap-1 rounded-full bg-chip pr-2.5 pl-1.5 text-xs font-medium"><Icon name="check" size={16} />Eligible</span>}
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

const MANAGE: Record<string, string> = {
  "Watch Page ads": "/studio/content",
  "Shorts Feed ads": "/studio/content?tab=shorts",
  Shopping: "/studio/shopping",
  "Channel memberships": "/studio/earn?tab=memberships",
  Supers: "/studio/earn?tab=supers",
};

function Partner({ products, memberships, supers, revenue }: { products: number; memberships: boolean; supers: boolean; revenue: Awaited<ReturnType<typeof channelRevenue>> }) {
  const ways: [React.ComponentProps<typeof Icon>["name"], string, string, boolean, number | null][] = [
    ["yourVideos", "Watch Page ads", "Earn from ads shown before and during your videos", true, revenue.watch_ads],
    ["shorts", "Shorts Feed ads", "Earn from ads shown between Shorts in the Shorts feed", true, revenue.shorts_ads],
    ["purchases", "YouTube Premium", "Earn when Premium members watch your content", true, revenue.premium],
    ["community", "Channel memberships", "Offer perks to viewers who join your channel", memberships, revenue.membership],
    ["liked", "Supers", "Let viewers buy Super Chat, Super Stickers and Super Thanks", supers, revenue.super_chat + revenue.super_sticker + revenue.super_thanks],
    ["shopping", "Shopping", products ? `${products} product${products === 1 ? "" : "s"} in your store` : "Tag products in your videos and set up your store", products > 0, null],
  ];
  return (
    <>
      <section className={`${card} flex items-center gap-5 px-6 py-5`}>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-chip">
          <Icon name="check" />
        </span>
        <div>
          <h2 className="text-lg font-bold">You&apos;re in the YouTube Partner Program</h2>
          <p className="mt-1 text-sm text-muted">Your channel can earn money from ads, YouTube Premium and fan funding.</p>
        </div>
      </section>
      <section className={`${card} px-6 py-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-lg font-bold">Ways to earn</h2>
          <Link href="/studio/analytics?tab=revenue" className="text-sm text-muted hover:text-text">
            {formatMoney(revenue.total)} in the last 28 days
          </Link>
        </div>
        <ul className="mt-2 divide-y divide-studio-border">
          {ways.map(([icon, title, text, on, amount]) => (
            <li key={title} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <Icon name={icon} className="shrink-0 text-muted" />
              <div className="flex-1 max-sm:basis-[calc(100%-40px)]">
                <p className="text-base">{title}</p>
                <p className="text-sm text-muted">{text}</p>
              </div>
              <span className={`text-right text-sm max-sm:ml-10 ${on ? "font-medium" : "text-muted"}`}>{!on ? "Not set up" : amount == null ? "On" : formatMoney(amount)}</span>
              {MANAGE[title] && (
                <Link href={MANAGE[title]} className={`${secondary} ml-2`}>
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
      <h2 className="text-lg font-bold">We&apos;re reviewing your channel</h2>
      <p className="mt-1 text-sm text-muted">Reviewers check that your channel follows YouTube&apos;s policies and guidelines. This usually takes about a month.</p>
      <ol className="mt-4 divide-y divide-studio-border border-t border-studio-border">
        <li className="flex items-center gap-4 py-3">
          <Icon name="check" />
          <span className="flex-1 text-base">Review base terms</span>
          <span className="text-sm text-muted">Accepted</span>
        </li>
        <li className="flex items-center gap-4 py-3">
          <Icon name="scheduled" className="text-muted" />
          <span className="flex-1 text-base">Get reviewed</span>
          <span className="text-sm text-muted">In progress</span>
        </li>
      </ol>
    </section>
  );
}

const DAY = 86_400_000;

const tenure = (months: number) => {
  if (months < 1) return "Less than a month";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? "" : "s"}` : "");
  return [part(years, "year"), part(rest, "month")].filter(Boolean).join(" ");
};

async function Memberships({ me, now }: { me: { id: string; channel: { id: string; handle: string } }; now: number }) {
  const channelId = me.channel.id;
  const members = await channelMembers(channelId);
  const [{ rows }, levels, badges, emoji, stats, videos, comments, choices] = await Promise.all([
    run(
      `select c.memberships_on, c.recognition_on, c.milestones_on, c.member_trials, v.id intro, v.title, v.updated_at
       from channels c left join videos v on v.id = c.member_intro where c.id = ?`,
      [channelId],
    ),
    channelLevels(channelId),
    channelBadges(channelId),
    channelEmoji(channelId),
    memberStats(channelId, now),
    joinedOn(channelId, now - 90 * DAY),
    studioComments({ id: me.id, channelId }, readFilters({ members: "1", sort: "newest" })),
    introChoices(channelId),
  ]);
  const [r] = rows;
  const count = (id: string) => members.filter((m) => m.levelId === id).length;
  return (
    <MembershipsTab
      on={Boolean(r.memberships_on)}
      handle={me.channel.handle}
      features={{ recognition_on: Boolean(r.recognition_on), milestones_on: Boolean(r.milestones_on), member_trials: Boolean(r.member_trials) }}
      levels={levels.map((l) => ({ id: l.id, name: l.name, price: l.price, perks: l.perks, members: count(l.id) }))}
      intro={r.intro ? { title: r.title as string, thumbnail: thumbnailUrl(r.intro as string, r.updated_at, "mqdefault") } : null}
      choices={choices}
      badges={badges}
      emoji={emoji}
      slots={emojiSlots(members.length)}
      now={now}
      members={members.map((m) => ({ name: m.name, handle: m.handle, avatar: m.avatar, level: m.level, label: tenure(m.months), changedAt: m.changedAt, renewsAt: m.renewsAt, renews: m.renews, trial: m.trial }))}
      stats={stats}
      videos={videos}
      comments={comments.items.slice(0, 3).map((c) => ({ id: c.id, text: c.text, name: c.author.name, avatar: c.author.avatar, badge: c.badge, createdAt: c.createdAt, title: c.place.title }))}
    />
  );
}

async function Supers({ channelId, now }: { channelId: string; now: number }) {
  const [supers, revenue, { rows }] = await Promise.all([
    channelSupers(channelId),
    channelRevenue(channelId, now - 28 * DAY, now),
    run(
      `select p.kind, p.amount, p.created_at, u.first_name, u.last_name, c.name channel_name, c.avatar_id, v.id video_id, v.title
       from purchases p join users u on u.id = p.user_id left join channels c on c.user_id = p.user_id left join videos v on v.id = p.video_id
       where p.channel_id = ? and p.kind in ('super_chat', 'super_sticker', 'super_thanks') order by p.created_at desc limit 20`,
      [channelId],
    ),
  ]);
  return (
    <SupersTab
      initial={supers}
      totals={[
        { label: "Super Chat", amount: revenue.super_chat, count: revenue.counts.super_chat },
        { label: "Super Stickers", amount: revenue.super_sticker, count: revenue.counts.super_sticker },
        { label: "Super Thanks", amount: revenue.super_thanks, count: revenue.counts.super_thanks },
        { label: "Memberships", amount: revenue.membership, count: revenue.counts.membership },
      ]}
      recent={rows.map((r) => ({
        kind: r.kind as string,
        amount: Number(r.amount),
        name: (r.channel_name as string | null) ?? [r.first_name, r.last_name].filter(Boolean).join(" "),
        avatar: mediaUrl(r.avatar_id as string | null),
        video: r.video_id ? { id: r.video_id as string, title: r.title as string } : null,
        at: Number(r.created_at),
      }))}
    />
  );
}

async function Earn({ searchParams }: { searchParams: PageProps<"/studio/earn">["searchParams"] }) {
  const [me, now, { tab }] = await Promise.all([access("revenue"), requestTime(), searchParams]);
  if (!me) return <NoAccess />;
  const p = await earnProgress(me.channel.id, now);
  const fan = eligible(p, "fan");
  const active: EarnTab = tab === "memberships" || tab === "supers" ? tab : "overview";
  if (p.status === "partner" && active !== "overview") {
    return (
      <div className="px-8 pt-6 pb-10">
        <h1 className="text-[32px] leading-10 font-bold">Earn</h1>
        <EarnTabs active={active} />
        <ReadOnly>{active === "memberships" ? <Memberships me={me} now={now} /> : <Supers channelId={me.channel.id} now={now} />}</ReadOnly>
      </div>
    );
  }
  const flags = p.status === "partner" ? (await run("select memberships_on, super_chat_on, super_stickers_on, super_thanks_on from channels where id = ?", [me.channel.id])).rows[0] : null;
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Earn</h1>
      {p.status === "partner" && <EarnTabs active="overview" />}
      <div className="mt-6 flex max-w-[1040px] flex-col gap-6">
        {p.status === "partner" ? (
          <Partner
            products={await productCount(me.channel.id)}
            memberships={Boolean(flags?.memberships_on)}
            supers={Boolean(flags?.super_chat_on || flags?.super_stickers_on || flags?.super_thanks_on)}
            revenue={await channelRevenue(me.channel.id, now - 28 * DAY, now)}
          />
        ) : (
          <>
            {p.status === "review" ? (
              <Review />
            ) : (
              <section className={`${card} flex flex-wrap items-center justify-between gap-4 px-6 py-5`}>
                <div className="max-w-[620px]">
                  <h2 className="text-lg font-bold">Join YouTube Partner Program</h2>
                  <p className="mt-1 text-sm text-muted">
                    {fan
                      ? "Your channel meets the requirements. Apply to start earning from fan funding and Shopping."
                      : "Reach the goals below to apply. You'll get access to more resources and features, like fan funding, Shopping and ads revenue sharing."}
                  </p>
                </div>
                <Only ability={fan ? "manage" : "edit"}>{fan ? <ApplyButton /> : <NotifyButton on={p.status === "notify"} />}</Only>
              </section>
            )}
            <Tier p={p} tier="fan" title="Fan funding and Shopping" text="Let fans support you and earn from products you feature">
              <Benefit icon="community" title="Channel memberships" text="Offer perks to viewers who join your channel for a monthly fee" locked={!fan} />
              <Benefit icon="liked" title="Supers" text="Super Chat, Super Stickers and Super Thanks" locked={!fan} />
              <Benefit icon="shopping" title="YouTube Shopping" text="Feature products from your store or other brands" locked={!fan} />
            </Tier>
            <Tier p={p} tier="ads" title="Ads revenue sharing" text="Earn a share of the money from ads and YouTube Premium">
              <Benefit icon="yourVideos" title="Watch Page ads" text="Ads before and during your videos" locked />
              <Benefit icon="shorts" title="Shorts Feed ads" text="Ads shown between Shorts in the Shorts feed" locked />
              <Benefit icon="purchases" title="YouTube Premium" text="A share of Premium members' subscription fees" locked />
            </Tier>
          </>
        )}
      </div>
    </div>
  );
}

export default function StudioEarn({ searchParams }: PageProps<"/studio/earn">) {
  return (
    <Suspense>
      <Earn searchParams={searchParams} />
    </Suspense>
  );
}
