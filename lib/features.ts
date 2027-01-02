import "server-only";
import { cache } from "react";
import { run } from "./db";
import { type Feature, type Level, needs, unlocks } from "./featureTypes";

export type Standing = { level: Level; phone: boolean; history: boolean };

const now = "unixepoch() * 1000";
const historyOf = (c: string) => `((${c}.established or (select count(*) from videos u where u.channel_id = ${c}.id and u.visibility = 'public' and u.status = 'ready' and u.published_at <= ${now}) >= 3)
  and not exists (select 1 from removal_requests s where s.uploader_id = ${c}.id and s.status in ('removed', 'countered')
    and (${c}.copyright_school is null or max(${c}.copyright_school, s.removal_at) + 90 * 86400000 > ${now})))`;

export const advanced = (c = "c") => `(${c}.phone_at is not null and ${historyOf(c)}) advanced`;

export const standing = cache(async (channelId: string): Promise<Standing> => {
  const { rows } = await run(`select c.phone_at is not null phone, ${historyOf("c")} history from channels c where c.id = ?`, [channelId]);
  const [phone, history] = [Boolean(rows[0]?.phone), Boolean(rows[0]?.history)];
  return { level: !phone ? "standard" : history ? "advanced" : "intermediate", phone, history };
});

export async function locked(channelId: string, feature: Feature) {
  return unlocks((await standing(channelId)).level, feature) ? null : { error: needs(feature) };
}
