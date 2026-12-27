"use server";

import { access } from "../access";
import { recentSubscribers, type Subscriber } from "../dashboard";

export async function loadSubscribers(days: number, sort: "recent" | "count"): Promise<Subscriber[]> {
  const me = await access("view");
  if (!me) return [];
  return recentSubscribers(me.channel.id, days ? Date.now() - days * 86_400_000 : 0, sort, 200);
}
