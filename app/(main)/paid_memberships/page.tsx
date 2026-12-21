import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon, type IconName } from "@/components/icons";
import { PlayMark } from "@/components/Logo";
import MembershipCard, { type MembershipView } from "@/components/premium/MembershipCard";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { setPremiumRenewal } from "@/lib/actions/premium";
import { BRAND } from "@/lib/brand";
import { PREMIUM_PLANS } from "@/lib/premium";
import { premiumState } from "@/lib/purchases";
import { viewer } from "@/lib/session";
import { formatMoney } from "@/lib/supers";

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
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="purchases" title="See your purchases and memberships" text="Sign in to see the memberships and content you've bought" next="/paid_memberships" />;
  const premium = await premiumState(me.id);
  const memberships: MembershipView[] = [];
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
    });
  }
  return (
    <div className="mx-auto max-w-[760px] px-6 pt-8 pb-16">
      <h1 className="text-[28px] leading-9">Purchases and memberships</h1>
      <h2 className="mt-8 text-xl">Memberships</h2>
      <div className="mt-4 space-y-3">
        {memberships.length ? (
          memberships.map((m) => <MembershipCard key={m.name} m={m} setRenewal={setPremiumRenewal} />)
        ) : (
          <Empty icon="community" title="No memberships" text="Channel memberships you join show up here, with their perks and renewal dates." />
        )}
      </div>
      <h2 className="mt-10 text-xl">Purchases</h2>
      <div className="mt-4">
        <Empty icon="purchases" title="No purchases" text="Movies, shows and other content you buy on YouTube show up here." />
      </div>
    </div>
  );
}

export default function PaidMemberships() {
  return (
    <Suspense>
      <Purchases />
    </Suspense>
  );
}
