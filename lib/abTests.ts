import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { run } from "./db";
import { localizeChannels, translations } from "./translations";
import type { VideoCard } from "./videos";

export type AbKind = "title" | "thumbnail" | "both";
export type AbResult = "winner" | "same" | "inconclusive" | "stopped";
export type AbOption = { title: string | null; thumb: string | null };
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
};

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
});

export const optionFile = (testId: string, option: number) => `ab-${testId}-${option}`;

const running = cache(async () => {
  const { rows } = await run(
    `select t.*, c.user_id owner from ab_tests t join videos v on v.id = t.video_id join channels c on c.id = v.channel_id
     where t.started_at is not null and t.ended_at is null`,
  );
  return new Map(rows.map((r) => [r.video_id as string, { ...toTest(r), owner: r.owner as string }]));
});

async function variant(videoId: string, viewerId: string | null | undefined) {
  const test = (await running()).get(videoId);
  if (!test || test.owner === viewerId) return null;
  const key = viewerId ?? (await cookies()).get("vk")?.value;
  if (!key) return null;
  const option = createHash("sha1").update(`${test.id}:${key}`).digest().readUInt32BE(0) % test.options.length;
  return { testId: test.id, key, option, ref: `${test.id}.${option}`, title: test.options[option].title };
}

export async function withTests<T extends VideoCard>(cards: T[], viewerId: string | null | undefined): Promise<T[]> {
  const [shown, translated, channels] = await Promise.all([Promise.all(cards.map((c) => variant(c.id, viewerId))), translations(cards.map((c) => c.id)), localizeChannels(cards.map((c) => c.channel))]);
  return cards.map((card, i) => {
    const [v, t] = [shown[i], translated.get(card.id)];
    const thumbnail = t?.thumb ? `${card.thumbnail}&lang=${t.lang}` : v ? `${card.thumbnail}&ab=${v.ref}` : card.thumbnail;
    return { ...card, title: t?.title ?? v?.title ?? card.title, thumbnail, channel: channels[i] };
  });
}

export const testTitle = async (videoId: string, viewerId: string | null | undefined) => (await variant(videoId, viewerId))?.title ?? null;

export async function testThumb(videoId: string, ref: string | null) {
  const [testId, option] = ref?.split(".") ?? [];
  const test = testId ? (await running()).get(videoId) : null;
  return test?.id === testId && test?.options[Number(option)]?.thumb ? optionFile(testId, Number(option)) : null;
}

export async function markShown(videoId: string, ref: string, viewerId: string | null) {
  const v = await variant(videoId, viewerId);
  if (v?.ref === ref) await run("insert or ignore into ab_views (test_id, viewer, option, first_at) values (?, ?, ?, ?)", [v.testId, v.key, v.option, Date.now()]);
}
