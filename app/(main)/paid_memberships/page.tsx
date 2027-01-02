import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Icon, type IconName } from "@/components/icons";
import { PlayMark } from "@/components/Logo";
import PageSuspense from "@/components/PageSuspense";
import MembershipCard, { type MembershipView } from "@/components/premium/MembershipCard";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import Avatar from "@/components/Avatar";
import { setMembershipRenewal } from "@/lib/actions/memberships";
import { setPremiumRenewal } from "@/lib/actions/premium";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { userMemberships } from "@/lib/memberships";
import { moviePurchases } from "@/lib/movies";
import { timeLeft } from "@/lib/movieTypes";
import { PREMIUM_PLANS } from "@/lib/premium";
import { familyManager, premiumState } from "@/lib/purchases";
import { viewer } from "@/lib/session";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Purchases and memberships" };

function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-divider px-6 py-5">
      <Icon name={icon} className="shrink-0 text-muted" />
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}

async function Purchases() {
  const [me] = await Promise.all([viewer(), connection()]);
  if (!me) return <SignedOutPrompt icon="purchases" title="See your purchases and memberships" text="Sign in to see the memberships and content you've bought" next="/paid_memberships" />;
  const [premium, channels, bought, now] = await Promise.all([premiumState(me.id), userMemberships(me.id), moviePurchases(me.id), requestTime()]);
  const sharedBy = me.premium && !premium?.active ? await familyManager(me.id) : null;
  const memberships: (MembershipView & { channelId?: string })[] = [];
  if (premium?.active) {
    const info = PREMIUM_PLANS[premium.plan];
    memberships.push({
      name: `${BRAND} ${info.name}`,
      label: info.label,
      art: <PlayMark className="w-8" />,
      price: info.recurring ? `${formatMoney(info.price)}/month` : `${formatMoney(info.price)} for 12 months`,
      until: premium.until,
      renews: premium.renews,
      trial: premium.trial,
      fixed: !info.recurring,
      href: "/premium",
      family: premium.plan === "family",
    });
  }
  for (const m of channels) {
    memberships.push({
      name: m.channel.name,
      label: m.giftedBy ? `Gift membership from ${m.giftedBy} • ${m.level}` : `Channel membership • ${m.level}`,
      art: <Avatar src={m.channel.avatar} name={m.channel.name} size={48} />,
      price: m.giftedBy ? "Free for 1 month" : `${formatMoney(m.price)}/month`,
      until: m.renewsAt,
      renews: m.renews,
      trial: m.trial,
      next: m.next ? `${m.next.name} (${formatMoney(m.next.price)}/month)` : undefined,
      fixed: Boolean(m.giftedBy),
      href: `/@${m.channel.handle}`,
      channelId: m.channelId,
    });
  }
  return (
    <div className="mx-auto max-w-[760px] px-6 pt-8 pb-16">
      <h1 className="text-[28px] leading-9">Purchases and memberships</h1>
      <h2 className="mt-8 text-xl">Memberships</h2>
      <div className="mt-4 space-y-3">
        {sharedBy && (
          <div className="flex items-center gap-x-4 gap-y-2 rounded-xl border border-divider px-6 py-5 max-sm:flex-wrap">
            <div className="flex size-12 shrink-0 items-center justify-center">
              <PlayMark className="w-8" />
            </div>
            <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-64px)]">
              <Link href="/premium" className="text-base font-medium hover:underline">{`${BRAND} ${PREMIUM_PLANS.family.name}`}</Link>
              <p className="text-sm text-muted">{PREMIUM_PLANS.family.label}</p>
              <p className="mt-1 text-sm">
                Shared by <span translate="no">{sharedBy}</span>
              </p>
            </div>
            <Link href="/myaccount/family" className="flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover max-sm:ml-12">
              Family group
            </Link>
          </div>
        )}
        {memberships.length ? (
          memberships.map((m) => <MembershipCard key={m.channelId ?? "premium"} m={m} setRenewal={m.channelId ? setMembershipRenewal.bind(null, m.channelId) : setPremiumRenewal} />)
        ) : sharedBy ? null : (
          <Empty icon="community" title="No memberships" text="Channel memberships you join show up here, with their perks and renewal dates." />
        )}
      </div>
      <h2 className="mt-10 text-xl">Purchases</h2>
      <div className="mt-4">
        {bought.length ? (
          <ul className="divide-y divide-divider rounded-xl border border-divider">
            {bought.map((p) => (
              <li key={p.id}>
                <Link href={`/watch?v=${p.videoId}`} className="flex items-center gap-4 px-6 py-4 hover:bg-hover">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.thumbnail} alt="" className="aspect-video w-28 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p translate="no" className="truncate text-sm font-medium">{p.title}</p>
                    <p className="mt-0.5 text-sm text-muted">{`${p.kind === "buy" ? "Bought" : "Rented"} ${formatDate(p.at)}${p.kind === "rent" ? ` • ${p.owned?.until ? timeLeft(p.owned.until, now) : "Expired"}` : ""}`}</p>
                  </div>
                  <span className="shrink-0 text-sm">{formatMoney(p.amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="purchases" title="No purchases" text="Movies you buy or rent show up here." />
        )}
      </div>
    </div>
  );
}

export default function PaidMemberships() {
  return (
    <PageSuspense>
      <Purchases />
    </PageSuspense>
  );
}
