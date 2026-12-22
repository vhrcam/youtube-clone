"use server";

import { createPromotion, promotionDays, type PromotionInput, type PromotionStatus, setPromotionStatus, updatePromotion } from "../promotions";
import { viewer } from "../session";

export async function promote(input: PromotionInput): Promise<{ error?: string }> {
  const me = await viewer();
  if (!me?.channel) return { error: "Create a channel first" };
  return createPromotion(me.id, me.channel.id, input);
}

export async function savePromotion(id: string, input: PromotionInput): Promise<{ error?: string }> {
  const me = await viewer();
  if (!me) return { error: "Sign in first" };
  return updatePromotion(me.id, id, input);
}

export async function changePromotion(id: string, status: PromotionStatus) {
  const me = await viewer();
  if (me && ["active", "paused", "ended"].includes(status)) await setPromotionStatus(me.id, id, status);
}

export async function loadPromotionDays(id: string) {
  const me = await viewer();
  return me ? promotionDays(me.id, id, Date.now()) : null;
}
