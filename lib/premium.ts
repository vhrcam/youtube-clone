export type PremiumPlanId = "individual" | "annual" | "family" | "student" | "lite";

export type PremiumPlanInfo = { name: string; label: string; price: number; recurring?: "month"; trial: boolean; months: number };

export const PREMIUM_PLANS: Record<PremiumPlanId, PremiumPlanInfo> = {
  individual: { name: "Premium", label: "Individual monthly membership", price: 1599, recurring: "month", trial: true, months: 1 },
  annual: { name: "Premium", label: "Individual annual membership", price: 15999, trial: false, months: 12 },
  family: { name: "Premium", label: "Family membership", price: 2699, recurring: "month", trial: true, months: 1 },
  student: { name: "Premium", label: "Student membership", price: 899, recurring: "month", trial: true, months: 1 },
  lite: { name: "Premium Lite", label: "Premium Lite monthly membership", price: 899, recurring: "month", trial: true, months: 1 },
};

export const SWITCHES: Partial<Record<PremiumPlanId, PremiumPlanId[]>> = { lite: ["individual", "annual", "family", "student"], individual: ["family"], student: ["family"] };

export const fullPremium = (me: { premium: boolean; premiumPlan: PremiumPlanId | null } | null) => Boolean(me?.premium && me.premiumPlan !== "lite");

export const CANCEL_REASONS = ["It costs too much", "I don't use it enough", "I'm having technical issues", "I'm switching to a different membership", "Other"];

export const addMonths = (ms: number, months: number) => {
  const d = new Date(ms);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
};

export function unusedCredit(plan: PremiumPlanId, until: number, now: number) {
  const { price, months } = PREMIUM_PLANS[plan];
  return Math.round((price * Math.max(0, until - now)) / (until - addMonths(until, -months)));
}
