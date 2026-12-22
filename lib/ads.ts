import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { type Ad, type AdEvent, type AdSlot, type Goal, GOALS, MID_ROLL_SECONDS, MIN_AD_SECONDS } from "./adTypes";
import { SITE } from "./brand";
import { batch, run } from "./db";
import { newId } from "./ids";
import { mediaUrl } from "./media";
import { regionName } from "./regions";
import { viewer } from "./session";
import { thumbnailUrl } from "./videos";

const DAY = 86_400_000;
const FLOOR = 10_000;
const PER_DAY = 4;
const PRE_GAP = 5 * 60_000;
const MID_GAP = 3 * 60_000;

type Token = { n: string; p: string; s: AdSlot; h: string | null; c: number; o: string; t: number };
type Host = { id: string; channelId: string; category: string; duration: number };

const g = globalThis as typeof globalThis & { __ytAdKey?: Buffer };
const hmac = (body: string) => createHmac("sha256", (g.__ytAdKey ??= randomBytes(32))).update(body).digest("base64url");

function sign(token: Token) {
  const body = Buffer.from(JSON.stringify(token)).toString("base64url");
  return `${body}.${hmac(body)}`;
}

function open(id: string): Token | null {
  const [body, mac] = id.split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(hmac(body));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const token = JSON.parse(Buffer.from(body, "base64url").toString()) as Token;
  return Date.now() - token.t < DAY ? token : null;
}

function ageBand(birthday: unknown) {
  const born = typeof birthday === "string" ? Date.parse(birthday) : NaN;
  if (Number.isNaN(born)) return null;
  const age = Math.floor((Date.now() - born) / (365.25 * DAY));
  if (age < 18) return "under 18";
  return age < 25 ? "18-24" : age < 35 ? "25-34" : age < 45 ? "35-44" : age < 55 ? "45-54" : age < 65 ? "55-64" : "65+";
}

const audience = cache(async () => {
  const [me, jar] = await Promise.all([viewer(), cookies()]);
  const base = { me, owner: me?.id ?? jar.get("vk")?.value ?? "", country: jar.get("gl")?.value ?? "US", age: null as string | null, gender: "unknown", personalized: true };
  if (!me) return base;
  const { rows } = await run("select birthday, gender, ads_personalized from users where id = ?", [me.id]);
  const age = ageBand(rows[0]?.birthday);
  const gender = String(rows[0]?.gender ?? "").toLowerCase();
  return { ...base, age, gender: gender === "female" || gender === "male" ? gender : "unknown", personalized: Boolean(rows[0]?.ads_personalized) && age !== "under 18" };
});

type Audience = Awaited<ReturnType<typeof audience>>;

async function interests(who: Audience) {
  if (!who.personalized || !who.owner) return new Set<string>();
  const { rows } = who.me
    ? await run("select distinct v.category from watch_history h join videos v on v.id = h.video_id where h.user_id = ? and h.watched_at >= ?", [who.owner, Date.now() - 30 * DAY])
    : await run("select distinct v.category from video_views w join videos v on v.id = w.video_id where w.viewer = ? and w.created_at >= ?", [who.owner, Date.now() - 30 * DAY]);
  return new Set(rows.map((r) => r.category as string));
}

const list = (json: unknown) => JSON.parse(json as string) as string[];

async function auction(slot: AdSlot, count: number, host: Host | null, topic?: string, kids = false): Promise<Ad[]> {
  const viewing = await audience();
  const who = kids ? { ...viewing, personalized: false } : viewing;
  const inStream = slot === "pre" || slot === "mid";
  if (who.me?.premium && !(who.me.premiumPlan === "lite" && (!inStream || host?.category === "Music"))) return [];
  const now = Date.now();
  const slots = inStream ? "'pre', 'mid'" : slot === "shorts" ? "'shorts'" : "'home', 'search', 'watch'";
  const [{ rows }, liked] = await Promise.all([
    run(
      `select p.*, v.duration, v.updated_at, v.edited_at, v.category, c.handle, c.name, c.avatar_id, c.verified,
         coalesce(s.shown, 0) shown, coalesce(s.billed, 0) billed, coalesce(m.n, 0) seen
       from promotions p join videos v on v.id = p.video_id join channels c on c.id = p.channel_id
       left join (select promotion_id, count(*) shown, sum(cost > 0) billed from ad_serves where slot in (${slots}) and shown_at >= ? group by promotion_id) s on s.promotion_id = p.id
       left join (select promotion_id, count(*) n from ad_serves where ${who.me ? "user_id" : "viewer"} = ? and shown_at >= ? group by promotion_id) m on m.promotion_id = p.id
       where p.status = 'active' and p.starts_at <= ? and p.ends_at > ? and p.spent < p.budget * 10000
         and v.status = 'ready' and v.visibility in ('public', 'unlisted') and v.is_short = ? and v.duration >= ? and c.hidden_at is null
         and p.user_id != ? and p.channel_id != ?
         and not exists (select 1 from ad_preferences a where a.owner = ? and a.channel_id = p.channel_id and a.value = 'block')`,
      [now - 7 * DAY, who.owner, now - DAY, now, now, slot === "shorts" ? 1 : 0, MIN_AD_SECONDS, who.me?.id ?? "", host?.channelId ?? "", who.owner],
    ),
    interests(who),
  ]);
  const prior = inStream ? 0.32 : slot === "shorts" ? 0.45 : 0.03;
  const near = topic ?? host?.category;
  const ranked = rows
    .filter((r) => {
      const [countries, ages, genders, topics] = [list(r.countries), list(r.ages), list(r.genders), list(r.interests)];
      return (
        Number(r.seen) < PER_DAY &&
        (!countries.length || countries.includes(who.country)) &&
        (!ages.length || (who.personalized && who.age != null && ages.includes(who.age))) &&
        (!genders.length || genders.includes(who.personalized ? who.gender : "unknown")) &&
        (!topics.length || (near != null && topics.includes(near)) || topics.some((t) => liked.has(t)))
      );
    })
    .map((r) => {
      const elapsed = (now - Number(r.starts_at)) / (Number(r.ends_at) - Number(r.starts_at));
      const used = Number(r.spent) / (Number(r.budget) * 10_000);
      const pace = Math.min(2, Math.max(0.3, (elapsed + 0.05) / (used + 0.05)));
      const bid = GOALS[r.goal as Goal].bid * pace;
      const rate = (Number(r.billed) + prior * 30) / (Number(r.shown) + 30);
      const relevance = r.category === near ? 1.5 : liked.has(r.category as string) ? 1.25 : 1;
      const weight = (rate * relevance) / (1 + Number(r.seen));
      return { r, bid, weight, score: bid * weight };
    })
    .sort((a, b) => b.score - a.score);
  const winners = ranked.filter((a, i) => ranked.findIndex((b) => b.r.channel_id === a.r.channel_id) === i).slice(0, count);
  return winners.map((w) => {
    const next = ranked[ranked.indexOf(w) + 1];
    const price = Math.round(Math.min(w.bid, Math.max(FLOOR, next ? next.score / w.weight + 1000 : FLOOR)));
    return toAd(w.r, slot, { n: newId(), p: w.r.id as string, s: slot, h: host?.id ?? null, c: price, o: who.owner, t: now });
  });
}

function toAd(r: Record<string, unknown>, slot: AdSlot, token: Token): Ad {
  const id = r.video_id as string;
  const duration = Number(r.duration);
  const goal = r.goal as Goal;
  const url = r.url as string | null;
  return {
    id: sign(token),
    videoId: id,
    title: r.headline as string,
    text: r.description as string,
    thumbnail: thumbnailUrl(id, r.updated_at),
    hls: `/stream/${id}/master.m3u8${r.edited_at == null ? "" : `?v=${Number(r.edited_at).toString(36)}`}`,
    duration,
    skipAfter: duration > 15 ? 5 : null,
    viewAfter: Math.min(slot === "shorts" ? 10 : 30, duration),
    channel: { id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null), verified: Boolean(r.verified) },
    cta: goal === "visits" ? ((r.cta as string | null) ?? "Learn more") : goal === "growth" ? "Subscribe" : "Watch now",
    href: goal === "visits" && url ? url : goal === "growth" ? `/@${r.handle}?sub_confirmation=1` : slot === "shorts" ? `/shorts/${id}` : `/watch?v=${id}`,
    site: goal === "visits" && url ? new URL(url).hostname.replace(/^www\./, "") : SITE,
  };
}

export async function adBreak(videoId: string, slot: "pre" | "mid") {
  const { rows } = await run(
    `select v.channel_id, v.category, v.duration, v.made_for_kids from videos v join channels c on c.id = v.channel_id
     where v.id = ? and v.status = 'ready' and c.partner = 'partner' and v.ads_on = 1 and coalesce(v.ad_rating, '[]') = '[]' and v.age_restricted = 0 and (v.live is null or v.live = 'ended')`,
    [videoId],
  );
  const v = rows[0];
  if (!v) return [];
  const who = await audience();
  const { rows: last } = await run(`select max(shown_at) at from ad_serves where ${who.me ? "user_id" : "viewer"} = ? and slot in ('pre', 'mid')`, [who.owner]);
  if (Date.now() - Number(last[0]?.at ?? 0) < (slot === "pre" ? PRE_GAP : MID_GAP)) return [];
  const duration = Number(v.duration);
  if (slot === "mid" && duration < MID_ROLL_SECONDS) return [];
  return auction(slot, duration >= (slot === "pre" ? 600 : 1800) ? 2 : 1, { id: videoId, channelId: v.channel_id as string, category: v.category as string, duration }, undefined, Boolean(v.made_for_kids));
}

export async function feedAds(slot: "home" | "search" | "watch", count: number, nearVideoId?: string) {
  const near = nearVideoId ? (await run("select category, made_for_kids from videos where id = ?", [nearVideoId])).rows[0] : null;
  return auction(slot, count, null, near?.category as string | undefined, Boolean(near?.made_for_kids));
}

export const shortsAd = async () => (await auction("shorts", 1, null))[0] ?? null;

export async function trackAd(id: string, event: AdEvent, seconds: number) {
  const token = open(id);
  if (!token) return;
  const who = await audience();
  if (token.o && token.o !== who.owner) return;
  const now = Date.now();
  const inFeed = token.s === "home" || token.s === "search" || token.s === "watch";
  if (event === "impression" || (event === "click" && inFeed)) {
    await run(
      `insert or ignore into ad_serves (id, promotion_id, slot, host_video_id, host_channel_id, user_id, viewer, shown_at)
       select ?, p.id, ?, h.id, h.channel_id, ?, ?, ? from promotions p left join videos h on h.id = ? where p.id = ?`,
      [token.n, token.s, who.me?.id ?? null, who.me ? null : who.owner || null, now, token.h, token.p],
    );
    if (event === "impression") return;
  }
  const { rows } = await run("select s.shown_at, s.cost, v.id video_id, v.duration from ad_serves s join promotions p on p.id = s.promotion_id join videos v on v.id = p.video_id where s.id = ?", [token.n]);
  const row = rows[0];
  if (!row) return;
  const elapsed = (now - Number(row.shown_at)) / 1000;
  const watched = Math.max(0, Math.min(seconds, elapsed + 2, Number(row.duration)));
  if (event === "skip") await run("update ad_serves set skipped_at = coalesce(skipped_at, ?), seconds = max(seconds, ?) where id = ?", [now, watched, token.n]);
  if (event === "complete") await run("update ad_serves set completed_at = coalesce(completed_at, ?), seconds = max(seconds, ?) where id = ?", [now, watched, token.n]);
  if (event === "click") {
    await run("update ad_serves set clicked_at = coalesce(clicked_at, ?), seconds = max(seconds, ?) where id = ?", [now, watched, token.n]);
    await bill(token);
  }
  if (event === "view" && !inFeed && watched >= Math.min(token.s === "shorts" ? 10 : 30, Number(row.duration)) - 2) {
    const { rowsAffected } = await run("update ad_serves set viewed_at = ?, seconds = max(seconds, ?) where id = ? and viewed_at is null", [now, watched, token.n]);
    if (!rowsAffected) return;
    await batch([
      { sql: "update videos set views = views + 1 where id = ?", args: [row.video_id] },
      {
        sql: "insert into video_views (id, video_id, user_id, viewer, source, watch_seconds, created_at) values (?, ?, ?, ?, 'ad', ?, ?)",
        args: [newId(), row.video_id, who.me?.id ?? null, who.me ? null : who.owner || null, watched, now],
      },
    ]);
    await bill(token);
  }
}

async function bill(token: Token) {
  const { rows } = await run(
    `update ad_serves set cost = (select max(0, min(?, p.budget * 10000 - p.spent)) from promotions p where p.id = ad_serves.promotion_id)
     where id = ? and cost = 0 returning cost`,
    [token.c, token.n],
  );
  const cost = Number(rows[0]?.cost ?? 0);
  if (cost) await run("update promotions set spent = spent + ?, status = case when spent + ? >= budget * 10000 then 'ended' else status end where id = ?", [cost, cost, token.p]);
}

export type AdInfo = { channel: { name: string; handle: string; avatar: string | null }; country: string; reasons: string[]; preference: "like" | "block" | null; personalized: boolean; signedIn: boolean };

export async function adInfo(id: string): Promise<AdInfo | null> {
  const token = open(id);
  if (!token) return null;
  const who = await audience();
  const [{ rows }, liked, host] = await Promise.all([
    run(
      `select p.countries, p.ages, p.genders, p.interests, v.category, c.name, c.handle, c.avatar_id, c.country,
         (select value from ad_preferences a where a.owner = ? and a.channel_id = c.id) preference
       from promotions p join channels c on c.id = p.channel_id join videos v on v.id = p.video_id where p.id = ?`,
      [who.owner, token.p],
    ),
    interests(who),
    token.h ? run("select category from videos where id = ?", [token.h]) : null,
  ]);
  const r = rows[0];
  if (!r) return null;
  const topics = [...list(r.interests), r.category as string];
  const reasons = [
    host?.rows[0] && topics.includes(host.rows[0].category as string) && "The video you're watching",
    token.s === "search" && "Your search terms",
    topics.some((t) => liked.has(t)) && "Your activity, like the videos you've watched",
    list(r.ages).length > 0 && who.age && `Your age (${who.age})`,
    list(r.genders).length > 0 && who.gender !== "unknown" && "Your gender",
    `Your general location, like your country (${regionName(who.country)})`,
    "The time of day or the page you're on",
  ].filter((x): x is string => Boolean(x));
  return {
    channel: { name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) },
    country: (r.country as string | null) ?? "United States",
    reasons,
    preference: r.preference === "like" || r.preference === "block" ? r.preference : null,
    personalized: who.personalized,
    signedIn: Boolean(who.me),
  };
}

export async function setAdPreference(id: string, value: "like" | "block" | null) {
  const token = open(id);
  const who = await audience();
  if (!token || !who.owner) return;
  if (value === null) await run("delete from ad_preferences where owner = ? and channel_id = (select channel_id from promotions where id = ?)", [who.owner, token.p]);
  else
    await run(
      `insert into ad_preferences (owner, channel_id, value, created_at) select ?, channel_id, ?, ? from promotions where id = ?
       on conflict (owner, channel_id) do update set value = excluded.value, created_at = excluded.created_at`,
      [who.owner, value, Date.now(), token.p],
    );
}

export const adVideoId = async (id: string) => {
  const token = open(id);
  return token ? ((await run("select video_id from promotions where id = ?", [token.p])).rows[0]?.video_id as string | undefined) : undefined;
};
