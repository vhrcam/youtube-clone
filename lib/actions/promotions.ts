"use server";

import { access, DENIED } from "../access";
import { locked } from "../features";
import { createPromotion, promotionDays, type PromotionInput, type PromotionStatus, setPromotionStatus, updatePromotion } from "../promotions";

export async function promote(input: PromotionInput): Promise<{ error?: string }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  return (await locked(me.channel.id, "promotions")) ?? createPromotion(me.id, me.channel.id, input);
}

export async function savePromotion(id: string, input: PromotionInput): Promise<{ error?: string }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  return updatePromotion(me.id, me.channel.id, id, input);
}

export async function changePromotion(id: string, status: PromotionStatus) {
  const me = await access("edit");
  if (me && ["active", "paused", "ended"].includes(status)) await setPromotionStatus(me.channel.id, id, status);
}

export async function loadPromotionDays(id: string) {
  const me = await access("view");
  return me && promotionDays(me.channel.id, id, Date.now());
}
