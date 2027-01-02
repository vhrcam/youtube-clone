import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import { Only, ReadOnly } from "@/components/studio/Access";
import { ApplyAgainButton, NotifyButton, PayeeButton, TermsButton } from "@/components/studio/EarnActions";
import EarnTabs from "@/components/studio/EarnTabs";
import MembershipsTab from "@/components/studio/MembershipsTab";
import SupersTab from "@/components/studio/SupersTab";
import NoAccess from "@/components/studio/NoAccess";
import { card, secondary } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { readFilters } from "@/lib/commentFilters";
import { run } from "@/lib/db";
import { formatCount, formatDate } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { channelBadges, channelEmoji, channelLevels, channelMembers, emojiSlots, joinedOn, memberStats } from "@/lib/memberships";
import { earnProgress, eligible, type EarnProgress, partnership, TIERS } from "@/lib/partner";
import { type Agreement, DAY, type Payee, REAPPLY, RELINK } from "@/lib/partnerTypes";
import { channelSupers, type PurchaseKind } from "@/lib/purchases";
import { regionsByName } from "@/lib/regions";
import { revenueOf, salesByKind } from "@/lib/revenue";
import { productCount } from "@/lib/shopping";
import { introChoices } from "@/lib/studio";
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

type Partnership = Awaited<ReturnType<typeof partnership>>;
type Way = { icon: React.ComponentProps<typeof Icon>["name"]; title: string; text: string; module: Agreement; on: boolean; amount: number | null; href?: string };

function Partner({ d, ads, products, memberships, supers, revenue }: { d: Partnership; ads: boolean; products: number; memberships: boolean; supers: boolean; revenue: Awaited<ReturnType<typeof revenueOf>> }) {
  const { watch, shorts } = d.accepted;
  const ways: Way[] = [
    { icon: "yourVideos", title: "Watch Page ads", text: "Earn from ads shown before and during your videos", module: "watch", on: true, amount: revenue.watch, href: "/studio/content" },
    { icon: "shorts", title: "Shorts Feed ads", text: "Earn from ads shown between Shorts in the Shorts feed", module: "shorts", on: true, amount: revenue.shorts, href: "/studio/content?tab=shorts" },
    ...(watch || shorts ? [{ icon: "purchases" as const, title: "YouTube Premium", text: "Earn when Premium members watch your content", module: watch ? ("watch" as const) : ("shorts" as const), on: true, amount: revenue.watchPremium + revenue.shortsPremium }] : []),
    { icon: "community", title: "Channel memberships", text: "Offer perks to viewers who join your channel", module: "commerce", on: memberships, amount: revenue.members, href: "/studio/earn?tab=memberships" },
    { icon: "liked", title: "Supers", text: "Let viewers buy Super Chat, Super Stickers and Super Thanks", module: "commerce", on: supers, amount: revenue.supers, href: "/studio/earn?tab=supers" },
    { icon: "shopping", title: "Shopping", text: products ? `${products} product${products === 1 ? "" : "s"} in your store` : "Tag products in your videos and set up your store", module: "commerce", on: products > 0, amount: null, href: "/studio/shopping" },
  ];
  return (
    <>
      <section className={`${card} flex items-center gap-5 px-6 py-5`}>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-chip">
          <Icon name="check" />
        </span>
        <div>
          <h2 className="text-lg font-bold">You&apos;re in the YouTube Partner Program</h2>
          <p className="mt-1 text-sm text-muted">{ads ? "Your channel can earn money from ads, YouTube Premium and fan funding." : "Your channel can earn money from fan funding and Shopping."}</p>
        </div>
      </section>
      <section className={`${card} px-6 py-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-lg font-bold">Ways to earn</h2>
          <Link href="/studio/analytics?tab=revenue" className="text-sm text-muted hover:text-text">
            {formatMoney(revenue.revenue)} in the last 28 days
          </Link>
        </div>
        <ul className="mt-2 divide-y divide-studio-border">
          {ways.map(({ icon, title, text, module, on, amount, href }) => {
            const accepted = d.accepted[module] != null;
            const locked = !accepted && module !== "commerce" && !ads;
            return (
              <li key={title} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <Icon name={icon} className="shrink-0 text-muted" />
                <div className="flex-1 max-sm:basis-[calc(100%-40px)]">
                  <p className="text-base">{title}</p>
                  <p className="text-sm text-muted">{text}</p>
                </div>
                {accepted && <span className={`text-right text-sm max-sm:ml-10 ${on ? "font-medium" : "text-muted"}`}>{!on ? "Not set up" : amount == null ? "On" : formatMoney(amount)}</span>}
                {accepted && href && (
                  <Link href={href} className={`${secondary} ml-2`}>
                    {on ? "Manage" : "Set up"}
                  </Link>
                )}
                {locked && <Icon name="lock" size={20} className="shrink-0 text-muted" />}
                {!accepted && !locked && (
                  <span className="max-sm:ml-10">
                    <Only ability="manage">
                      <TermsButton kind={module} then={module === "commerce" ? href : undefined} />
                    </Only>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function Account({ payee, email, country, now }: { payee: Payee | null; email: string; country: string; now: number }) {
  const free = payee ? payee.linkedAt + RELINK : 0;
  return (
    <section className={`${card} flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-6 py-5`}>
      <div>
        <h2 className="text-lg font-bold">AdSense for YouTube</h2>
        <p className="mt-1 text-sm text-muted">{payee ? `Linked on ${formatDate(payee.linkedAt)}` : "Link an account to get paid for what you earn."}</p>
        {payee && (
          <p className="mt-3 text-sm">
            <span translate="no">{payee.name}</span> <span className="text-muted">({payee.type === "business" ? "Business" : "Individual"})</span>
            <span className="mt-0.5 block text-muted" translate="no">
              {payee.id}
            </span>
          </p>
        )}
      </div>
      <Only ability="manage">
        <PayeeButton key={payee?.linkedAt} value={payee} email={email} country={country} locked={free > now ? `You can change this again on ${formatDate(free)}` : undefined} />
      </Only>
    </section>
  );
}

function Steps({ d, email, country }: { d: Partnership; email: string; country: string }) {
  const review = d.status === "review";
  const steps = [
    { title: "Review base terms", text: "Read and accept the YouTube Partner Program base terms", done: true },
    { title: "Sign up for AdSense for YouTube", text: "Create an account, or link one you already have, to get paid", done: d.payee != null },
    { title: "Get reviewed", text: review ? "We're checking that your channel follows YouTube's policies and guidelines. We'll notify you when there's a decision." : "Your channel is reviewed after you finish the first two steps", done: false },
  ];
  return (
    <section className={`${card} px-6 py-5`}>
      <h2 className="text-lg font-bold">{review ? "We're reviewing your channel" : "Apply to the YouTube Partner Program"}</h2>
      <ol className="mt-4 divide-y divide-studio-border border-t border-studio-border">
        {steps.map(({ title, text, done }, i) => (
          <li key={title} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${done ? "bg-[#2ba640] text-white" : "bg-chip"}`}>{done ? <Icon name="check" size={20} /> : i + 1}</span>
            <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-48px)]">
              <p className="text-base">{title}</p>
              <p className="text-sm text-muted">{text}</p>
            </div>
            {done && <span className="text-sm font-medium text-[#2ba640]">Done</span>}
            {i === 1 && !done && (
              <Only ability="manage">
                <PayeeButton email={email} country={country} />
              </Only>
            )}
            {i === 2 && review && <span className="text-sm text-muted">In progress</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Rejected({ until, ready }: { until: number; ready: boolean }) {
  return (
    <section className={`${card} flex flex-wrap items-center justify-between gap-4 px-6 py-5`}>
      <div className="max-w-[620px]">
        <h2 className="text-lg font-bold">Your channel wasn&apos;t accepted</h2>
        <p className="mt-1 text-sm text-muted">Channels with an active copyright strike can&apos;t join the YouTube Partner Program. You can see your strikes on your dashboard.</p>
        {!ready && <p className="mt-3 text-sm">You can apply again on {formatDate(until)}.</p>}
      </div>
      {ready ? (
        <Only ability="manage">
          <ApplyAgainButton />
        </Only>
      ) : (
        <Link href="/studio" className={secondary}>
          Go to dashboard
        </Link>
      )}
    </section>
  );
}

function Locked({ title, text }: { title: string; text: string }) {
  return (
    <section className={`${card} mt-6 flex max-w-[1040px] flex-wrap items-center justify-between gap-4 px-6 py-5`}>
      <div className="max-w-[620px]">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
      <Only ability="manage">
        <TermsButton kind="commerce" />
      </Only>
    </section>
  );
}

const AdsTier = ({ p }: { p: EarnProgress }) => (
  <Tier p={p} tier="ads" title="Ads revenue sharing" text="Earn a share of the money from ads and YouTube Premium">
    <Benefit icon="yourVideos" title="Watch Page ads" text="Ads before and during your videos" locked />
    <Benefit icon="shorts" title="Shorts Feed ads" text="Ads shown between Shorts in the Shorts feed" locked />
    <Benefit icon="purchases" title="YouTube Premium" text="A share of Premium members' subscription fees" locked />
  </Tier>
);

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
  const [supers, sold, { rows }] = await Promise.all([
    channelSupers(channelId),
    salesByKind({ channelId }, now - 28 * DAY, now),
    run(
      `select p.kind, p.amount, p.created_at, u.first_name, u.last_name, c.name channel_name, c.avatar_id, v.id video_id, v.title
       from purchases p join users u on u.id = p.user_id left join channels c on c.user_id = p.user_id left join videos v on v.id = p.video_id
       where p.channel_id = ? and p.kind in ('super_chat', 'super_sticker', 'super_thanks') order by p.created_at desc limit 20`,
      [channelId],
    ),
  ]);
  const total = (...kinds: PurchaseKind[]) => sold.filter((r) => kinds.includes(r.kind)).reduce((sum, r) => ({ amount: sum.amount + r.amount, count: sum.count + r.count }), { amount: 0, count: 0 });
  return (
    <SupersTab
      initial={supers}
      totals={[
        { label: "Super Chat", ...total("super_chat") },
        { label: "Super Stickers", ...total("super_sticker") },
        { label: "Super Thanks", ...total("super_thanks") },
        { label: "Memberships", ...total("membership", "gift") },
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
  const { id } = me.channel;
  const [p, d, { rows }] = await Promise.all([
    earnProgress(id, now),
    partnership(id),
    run("select country, memberships_on, super_chat_on or super_stickers_on or super_thanks_on supers from channels where id = ?", [id]),
  ]);
  const fan = eligible(p, "fan");
  const partner = d.status === "partner";
  const account = { email: me.email, country: regionsByName().find((r) => r.name === rows[0]?.country)?.code ?? "US" };
  if (partner && (tab === "memberships" || tab === "supers")) {
    const memberships = tab === "memberships";
    return (
      <div className="px-8 pt-6 pb-10">
        <h1 className="text-[32px] leading-10 font-bold">Earn</h1>
        <EarnTabs active={tab} />
        {d.accepted.commerce ? (
          <ReadOnly>{memberships ? <Memberships me={me} now={now} /> : <Supers channelId={id} now={now} />}</ReadOnly>
        ) : memberships ? (
          <Locked title="Channel memberships" text="Let viewers join your channel through monthly payments and get members-only perks." />
        ) : (
          <Locked title="Supers" text="Let viewers show their support with Super Chat, Super Stickers and Super Thanks." />
        )}
      </div>
    );
  }
  const reapply = (d.decidedAt ?? 0) + REAPPLY;
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Earn</h1>
      {partner && <EarnTabs active="overview" />}
      <div className="mt-6 flex max-w-[1040px] flex-col gap-6">
        {partner ? (
          <>
            <Partner
              d={d}
              ads={eligible(p, "ads") || Boolean(d.accepted.watch || d.accepted.shorts)}
              products={await productCount(id)}
              memberships={Boolean(rows[0].memberships_on)}
              supers={Boolean(rows[0].supers)}
              revenue={await revenueOf({ channelId: id }, now - 28 * DAY, now)}
            />
            <Account payee={d.payee} now={now} {...account} />
            {!eligible(p, "ads") && !d.accepted.watch && !d.accepted.shorts && <AdsTier p={p} />}
          </>
        ) : (
          <>
            {d.status === "rejected" ? (
              <Rejected until={reapply} ready={reapply <= now && fan} />
            ) : d.accepted.base ? (
              <Steps d={d} {...account} />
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
                <Only ability={fan ? "manage" : "edit"}>{fan ? <TermsButton kind="base" label="Apply now" /> : <NotifyButton on={d.status === "notify"} />}</Only>
              </section>
            )}
            <Tier p={p} tier="fan" title="Fan funding and Shopping" text="Let fans support you and earn from products you feature">
              <Benefit icon="community" title="Channel memberships" text="Offer perks to viewers who join your channel for a monthly fee" locked={!fan} />
              <Benefit icon="liked" title="Supers" text="Super Chat, Super Stickers and Super Thanks" locked={!fan} />
              <Benefit icon="shopping" title="YouTube Shopping" text="Feature products from your store or other brands" locked={!fan} />
            </Tier>
            <AdsTier p={p} />
          </>
        )}
      </div>
    </div>
  );
}

export default function StudioEarn({ searchParams }: PageProps<"/studio/earn">) {
  return (
    <PageSuspense>
      <Earn searchParams={searchParams} />
    </PageSuspense>
  );
}
