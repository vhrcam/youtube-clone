"use server";

import { refresh } from "next/cache";
import { BRAND } from "../brand";
import { run } from "../db";
import { addMonths, PREMIUM_PLANS, SWITCHES, unusedCredit, type PremiumPlanId } from "../premium";
import { familyManager, premiumState, recordPurchase } from "../purchases";
import { loginViewer, viewer } from "../session";

async function offer(plan: PremiumPlanId) {
  const info = PREMIUM_PLANS[plan];
  const me = await (plan === "family" ? loginViewer() : viewer());
  if (!me) return { error: "Sign in to continue" };
  if (!info) return { error: "Something went wrong" };
  if (plan === "family" && !me.adult) return { error: "You need to be 18 or older to buy a family plan" };
  if (plan === "family" && (await familyManager(me.id))) return { error: "Leave your family group before you buy a family plan" };
  const state = await premiumState(me.id);
  const current = state?.active ? state : null;
  const switching = Boolean(current && SWITCHES[current.plan]?.includes(plan));
  if (me.premium && !switching) {
    return { error: plan === "family" && current?.plan === "annual" ? "Your annual membership has to end before you can get a family plan" : `You're already a ${BRAND} Premium member` };
  }
  return { me, info, trial: info.trial && !state?.trialUsed, credit: switching && !current!.trial ? unusedCredit(current!.plan, current!.until, Date.now()) : 0 };
}

export async function premiumTerms(plan: PremiumPlanId): Promise<{ error: string } | { trial: boolean; credit: number }> {
  const terms = await offer(plan);
  return "error" in terms ? { error: terms.error! } : { trial: terms.trial, credit: terms.credit };
}

export async function startPremium(plan: PremiumPlanId): Promise<{ error: string } | { on: string | null }> {
  const terms = await offer(plan);
  if ("error" in terms) return { error: terms.error! };
  const { me, info, trial, credit } = terms;
  await run("update users set premium_plan = ?, premium_until = ?, premium_renews = ?, premium_trial_used = max(premium_trial_used, ?) where id = ?", [
    plan,
    addMonths(Date.now(), info.months),
    info.recurring ? 1 : 0,
    trial ? 1 : 0,
    me.id,
  ]);
  await recordPurchase({ userId: me.id, kind: "premium", item: `${BRAND} ${info.name} (${info.label})`, amount: trial ? 0 : info.price - credit });
  const acting = await viewer();
  refresh();
  return { on: acting?.id === me.id ? null : (me.channel?.name ?? me.name) };
}

export async function setPremiumRenewal(renews: boolean) {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  await run("update users set premium_renews = ? where id = ? and premium_plan is not null and premium_plan != 'annual' and premium_until > ?", [renews ? 1 : 0, me.id, Date.now()]);
  refresh();
  return { ok: true as const };
}
