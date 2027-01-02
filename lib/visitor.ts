import "server-only";
import type { InStatement } from "@libsql/client";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { run } from "./db";
import { viewer } from "./session";

function ageBand(birthday: unknown) {
  const born = typeof birthday === "string" ? Date.parse(birthday) : NaN;
  if (Number.isNaN(born)) return null;
  const age = Math.floor((Date.now() - born) / (365.25 * 86_400_000));
  if (age < 18) return "under 18";
  return age < 25 ? "18-24" : age < 35 ? "25-34" : age < 45 ? "35-44" : age < 55 ? "45-54" : age < 65 ? "55-64" : "65+";
}

export const visitor = cache(async () => {
  const [me, jar] = await Promise.all([viewer(), cookies()]);
  const base = { me, owner: me?.id ?? jar.get("vk")?.value ?? "", country: jar.get("gl")?.value ?? "US", age: null as string | null, gender: "unknown", personalized: true };
  if (!me) return base;
  const { rows } = await run("select birthday, gender, ads_personalized from users where id = ?", [me.id]);
  const age = ageBand(rows[0]?.birthday);
  const gender = String(rows[0]?.gender ?? "").toLowerCase();
  return { ...base, age, gender: gender === "female" || gender === "male" ? gender : "unknown", personalized: Boolean(rows[0]?.ads_personalized) && age !== "under 18" };
});

function client(ua: string) {
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /CrOS/.test(ua) ? "ChromeOS" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Macintosh" : /Linux/.test(ua) ? "Linux" : "Other";
  if (/PlayStation|Xbox|Nintendo/i.test(ua)) return { os, device: "Game console" };
  if (/SmartTV|SMART-TV|GoogleTV|AppleTV|Web0S|BRAVIA|Tizen/i.test(ua)) return { os, device: "TV" };
  if (/iPad|Tablet/.test(ua) || (os === "Android" && !/Mobile/.test(ua))) return { os, device: "Tablet" };
  return { os, device: /Mobi/.test(ua) ? "Mobile phone" : "Computer" };
}

const DAY = 86_400_000;
const MONTH = 30.5 * DAY;

type NewView = { id: string; videoId: string; userId: string | null; viewer: string | null; source: string; detail?: string | null; listId?: string | null; seconds?: number; at: number };

export async function newView(v: NewView): Promise<InStatement> {
  const [who, head] = await Promise.all([visitor(), headers()]);
  const { device, os } = client(head.get("user-agent") ?? "");
  const before = v.at - 28 * DAY;
  return {
    sql: `insert into video_views (id, video_id, user_id, viewer, source, detail, list_id, watch_seconds, created_at, country, device, os, age, gender, premium, subscribed, months)
          values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (select count(*) from subscriptions s join videos v on v.channel_id = s.channel_id where v.id = ? and s.user_id = ?),
            (select count(distinct cast((? - p.created_at) / ${MONTH} as integer)) from video_views p join videos o on o.id = p.video_id
             where p.${v.userId ? "user_id" : "viewer"} = ? and p.created_at < ? and p.created_at >= ? and o.channel_id = (select channel_id from videos where id = ?)))`,
    args: [v.id, v.videoId, v.userId, v.viewer, v.source, v.detail ?? null, v.listId ?? null, v.seconds ?? 0, v.at, who.country, device, os, v.userId ? who.age : null, v.userId ? who.gender : "unknown", Number(Boolean(v.userId && who.me?.premium)), v.videoId, v.userId, before, v.userId ?? v.viewer, before, before - 365 * DAY, v.videoId],
  };
}
