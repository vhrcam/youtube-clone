import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { run } from "./db";
import { pickLanguage } from "./languages";
import { localizeChannels, preferredLanguages, translations } from "./translations";
import type { VideoCard } from "./videos";

export type AbKind = "title" | "thumbnail" | "both" | "dynamic";
export type AbResult = "winner" | "same" | "inconclusive" | "stopped";
export type AbOption = { title: string | null; thumb: string | null };
export const AUDIENCES = ["subscribed", "returning", "new"] as const;
type Chances = Record<(typeof AUDIENCES)[number], number[]>;
export type Test = {
  id: string;
  videoId: string;
  kind: AbKind;
  options: AbOption[];
  used: number | null;
  startedAt: number | null;
  endedAt: number | null;
  result: AbResult | null;
  winner: number | null;
  chances: Chances | null;
};

const DAY = 86_400_000;
const CONTROL = 0.1;

const number = (v: unknown) => (v == null ? null : Number(v));

export const toTest = (r: Record<string, unknown>): Test => ({
  id: r.id as string,
  videoId: r.video_id as string,
  kind: r.kind as AbKind,
  options: JSON.parse(r.options as string) as AbOption[],
  used: number(r.used),
  startedAt: number(r.started_at),
  endedAt: number(r.ended_at),
  result: (r.result as AbResult | null) ?? null,
  winner: number(r.winner),
  chances: r.chances ? (JSON.parse(r.chances as string) as Chances) : null,
});

export const optionFile = (testId: string, option: number) => `ab-${testId}-${option}`;

type Running = Test & { language: string | null; channelId: string; owner: string };

const running = cache(async () => {
  const { rows } = await run(
    `select t.*, v.language, c.id channel_id, c.user_id owner from ab_tests t join videos v on v.id = t.video_id join channels c on c.id = v.channel_id
     where t.started_at is not null and t.ended_at is null`,
  );
  return new Map(rows.map((r): [string, Running] => [r.video_id as string, { ...toTest(r), language: r.language as string | null, channelId: r.channel_id as string, owner: r.owner as string }]));
});

const draw = (seed: string) => createHash("sha1").update(seed).digest().readUInt32BE(0) / 2 ** 32;

// A viewer keeps the same option for a day. Control viewers always get the first one, so we can tell what the others gain.
async function dynamicOption(test: Running, key: string) {
  const day = Math.floor(Date.now() / DAY);
  const { rows } = await run(
    `select (select option from dynamic_shows where test_id = ? and viewer = ? and at >= ? order by at limit 1) shown,
       (select json_group_array(lang) from video_languages where video_id = ? and (title is not null or thumb is not null or audio = 'published')) languages,
       exists (select 1 from subscriptions where user_id = ? and channel_id = ?) subscribed,
       exists (select 1 from watch_history h join videos v on v.id = h.video_id where h.user_id = ? and v.channel_id = ?)
         or exists (select 1 from video_views w join videos v on v.id = w.video_id where w.viewer = ? and v.channel_id = ?) seen`,
    [test.id, key, day * DAY, test.videoId, key, test.channelId, key, test.channelId, key, test.channelId],
  );
  const [r] = rows;
  if (pickLanguage(test.language, JSON.parse(r.languages as string), await preferredLanguages())) return null;
  const audience = draw(`${test.id}:${key}`) < CONTROL ? "control" : r.subscribed ? "subscribed" : r.seen ? "returning" : "new";
  const chances = audience === "control" ? [1] : (test.chances?.[audience] ?? test.options.map(() => 1 / test.options.length));
  let left = draw(`${test.id}:${key}:${day}`);
  const option = number(r.shown) ?? Math.max(0, chances.findIndex((c) => (left -= c) < 0));
  return { option, audience, shown: r.shown != null };
}

async function variant(videoId: string, viewerId: string | null | undefined) {
  const test = (await running()).get(videoId);
  if (!test || test.owner === viewerId) return null;
  const key = viewerId ?? (await cookies()).get("vk")?.value;
  if (!key) return null;
  const dynamic = test.kind === "dynamic" ? await dynamicOption(test, key) : null;
  if (test.kind === "dynamic" && !dynamic) return null;
  const option = dynamic?.option ?? Math.floor(draw(`${test.id}:${key}`) * test.options.length);
  return { testId: test.id, key, option, ref: `${test.id}.${option}`, title: test.options[option].title, dynamic };
}

// Dynamic thumbnails only show in recommendations (Home and the watch page). Everywhere else has the default.
export async function withTests<T extends VideoCard>(cards: T[], viewerId: string | null | undefined, recommended = false): Promise<T[]> {
  const [shown, translated, channels] = await Promise.all([Promise.all(cards.map((c) => variant(c.id, viewerId))), translations(cards.map((c) => c.id)), localizeChannels(cards.map((c) => c.channel))]);
  return cards.map((card, i) => {
    const v = shown[i]?.dynamic && !recommended ? null : shown[i];
    const t = translated.get(card.id);
    const thumbnail = t?.thumb ? `${card.thumbnail}&lang=${t.lang}` : v ? `${card.thumbnail}&ab=${v.ref}` : card.thumbnail;
    return { ...card, title: t?.title ?? v?.title ?? card.title, thumbnail, channel: channels[i] };
  });
}

export async function testTitle(videoId: string, viewerId: string | null | undefined) {
  const v = await variant(videoId, viewerId);
  return v && (!v.dynamic || v.dynamic.shown) ? v.title : null;
}

export async function testThumb(videoId: string, ref: string | null) {
  const [testId, option] = ref?.split(".") ?? [];
  const test = testId ? (await running()).get(videoId) : null;
  return test?.id === testId && test?.options[Number(option)]?.thumb ? optionFile(testId, Number(option)) : null;
}

export async function markShown(videoId: string, ref: string, viewerId: string | null) {
  const v = await variant(videoId, viewerId);
  if (v?.ref !== ref) return;
  if (v.dynamic) await run("insert into dynamic_shows (test_id, viewer, audience, option, at) values (?, ?, ?, ?, ?)", [v.testId, v.key, v.dynamic.audience, v.option, Date.now()]);
  else await run("insert or ignore into ab_views (test_id, viewer, option, first_at) values (?, ?, ?, ?)", [v.testId, v.key, v.option, Date.now()]);
}
