"use server";

import { refresh } from "next/cache";
import { BRAND } from "../brand";
import { run } from "../db";
import { addMonths, PREMIUM_PLANS, type PremiumPlanId } from "../premium";
import { premiumState, recordPurchase } from "../purchases";
import { viewer } from "../session";

export async function startPremium(plan: PremiumPlanId): Promise<{ error: string } | { ok: true }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  const info = PREMIUM_PLANS[plan];
  if (!info) return { error: "Something went wrong" };
  if (me.premium) return { error: `You're already a ${BRAND} Premium member` };
  const state = await premiumState(me.id);
  const trial = info.trial && !state?.trialUsed;
  const now = Date.now();
  await run("update users set premium_plan = ?, premium_until = ?, premium_renews = ?, premium_trial_used = max(premium_trial_used, ?) where id = ?", [
    plan,
    addMonths(now, info.months),
    info.recurring ? 1 : 0,
    trial ? 1 : 0,
    me.id,
  ]);
  await recordPurchase({ userId: me.id, kind: "premium", item: `${BRAND} ${info.name} (${info.label})`, amount: trial ? 0 : info.price });
  refresh();
  return { ok: true };
}

export async function setPremiumRenewal(renews: boolean) {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  await run("update users set premium_renews = ? where id = ? and premium_plan is not null and premium_plan != 'annual' and premium_until > ?", [renews ? 1 : 0, me.id, Date.now()]);
  refresh();
  return { ok: true as const };
}
