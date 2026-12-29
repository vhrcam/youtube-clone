"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { openCheckout } from "@/components/purchase/Checkout";
import { toast } from "@/components/Toast";
import { premiumTerms, startPremium } from "@/lib/actions/premium";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { addMonths, PREMIUM_PLANS, type PremiumPlanId } from "@/lib/premium";

export type PremiumAccess = "signedOut" | "trial" | "paid" | "member" | "switch";

const SOLID = "bg-[#065fd4] text-white hover:bg-[#0556bf] dark:bg-[#3ea6ff] dark:text-[#0f0f0f]";
const LIGHT = "bg-[#def1ff] text-[#065fd4] hover:bg-[#cbe7ff] dark:bg-[#263850] dark:text-[#3ea6ff]";

export function usePremiumCheckout(access: PremiumAccess) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const buy = async (plan: PremiumPlanId) => {
    if (access === "signedOut") return router.push("/signin?next=%2Fpremium");
    if (busy) return;
    const info = PREMIUM_PLANS[plan];
    setBusy(true);
    const terms = await premiumTerms(plan);
    if ("error" in terms) {
      setBusy(false);
      return toast(terms.error);
    }
    const { trial, credit } = terms;
    const ok = await openCheckout({
      title: `${BRAND} ${info.name}`,
      detail: info.label,
      price: info.price,
      recurring: info.recurring,
      trial: trial ? "1-month" : undefined,
      startsAt: trial ? formatDate(addMonths(Date.now(), 1)) : undefined,
      credit,
    });
    const res = ok ? await startPremium(plan) : null;
    setBusy(false);
    if (!res) return;
    if ("error" in res) return toast(res.error);
    toast(res.on ? `Your family plan is on ${res.on}. Switch to that channel to use it.` : `Welcome to ${BRAND} ${info.name}`);
  };
  return { buy, busy };
}

export const ctaLabel = (access: PremiumAccess, plan: PremiumPlanId) =>
  access === "member" ? "Manage membership" : access === "switch" ? "Switch to this plan" : access !== "paid" && PREMIUM_PLANS[plan].trial ? "Try 1 month for $0" : `Get ${BRAND} ${PREMIUM_PLANS[plan].name}`;

export default function PremiumButton({ plan, access, light = false, wide = false, link = false }: { plan: PremiumPlanId; access: PremiumAccess; light?: boolean; wide?: boolean; link?: boolean }) {
  const { buy, busy } = usePremiumCheckout(access);
  const text = link && (access === "trial" || access === "signedOut") ? "1 month for $0" : ctaLabel(access, plan);
  const look = link
    ? "mt-3 inline-block text-sm font-medium text-[#065fd4] dark:text-[#3ea6ff]"
    : `flex h-12 items-center justify-center rounded-full px-5 text-lg font-medium ${wide ? "w-full" : "w-fit"} ${light ? LIGHT : SOLID}`;
  if (access === "member") {
    return (
      <Link href="/paid_memberships" className={look}>
        {text}
      </Link>
    );
  }
  return (
    <button onClick={() => buy(plan)} disabled={busy} className={look}>
      {text}
    </button>
  );
}

export function IndividualChoice({ access, monthly, annual }: { access: PremiumAccess; monthly: React.ReactNode; annual: React.ReactNode }) {
  const [plan, setPlan] = useState<PremiumPlanId>("individual");
  return (
    <>
      <label className="flex cursor-pointer gap-3 border-b border-black/20 dark:border-white/20">
        <input type="radio" name="individual" checked={plan === "individual"} onChange={() => setPlan("individual")} className="mt-[38px] size-5 accent-[#065fd4]" />
        {monthly}
      </label>
      <label className="flex cursor-pointer gap-3">
        <input type="radio" name="individual" checked={plan === "annual"} onChange={() => setPlan("annual")} className="mt-[38px] size-5 accent-[#065fd4]" />
        {annual}
      </label>
      <div className="mt-auto pt-4">
        <PremiumButton plan={plan} access={access} wide />
      </div>
    </>
  );
}
