import "server-only";
import { copyFile } from "node:fs/promises";
import path from "node:path";
import { type AbKind, type AbOption, type AbResult, optionFile, type Test, toTest } from "./abTests";
import { run } from "./db";
import { newId } from "./ids";
import { videoDir } from "./media";
import { indexVideo } from "./videos";

export type AbTest = Omit<Test, "videoId" | "options"> & {
  options: (AbOption & { image: string | null; viewers: number; share: number | null })[];
  endsAt: number | null;
};

type Arm = { viewers: number; mean: number; variance: number };

const LENGTH = 14 * 86_400_000;
const ENOUGH = 100;
const AUTO = /^auto[123]$/;

async function latest(videoId: string) {
  const { rows } = await run("select * from ab_tests where video_id = ? order by created_at desc limit 1", [videoId]);
  return rows[0] ? toTest(rows[0]) : null;
}

async function unfinished(videoId: string) {
  const test = await latest(videoId);
  return test && test.endedAt == null ? test : null;
}

export function cantTest(v: Record<string, unknown>, now = Date.now()) {
  if (v.is_short) return "A/B testing isn't available for Shorts";
  if (v.made_for_kids) return "A/B testing isn't available for videos made for kids";
  if (v.age_restricted) return "A/B testing isn't available for age-restricted videos";
  if (v.live === "live" || v.live === "upcoming") return "You can start an A/B test after your live stream ends";
  if (v.premiere_at != null && Number(v.premiere_at) + Number(v.duration) * 1000 > now) return "You can start an A/B test after your Premiere ends";
  return null;
}

export async function copyThumb(videoId: string, from: string, to: string) {
  const dir = path.join(videoDir(videoId), "thumbs");
  for (const size of ["", "_mq"]) await copyFile(path.join(dir, `${from}${size}.jpg`), path.join(dir, `${to}${size}.jpg`));
}

export async function createTest(videoId: string, kind: AbKind, options: (AbOption & { save?: (name: string) => Promise<void> })[]) {
  const id = newId();
  for (const [i, o] of options.entries()) await o.save?.(optionFile(id, i));
  const saved = options.map(({ title, thumb }) => ({ title, thumb }));
  await run("insert into ab_tests (id, video_id, kind, options, created_at) values (?, ?, ?, ?, ?)", [id, videoId, kind, JSON.stringify(saved), Date.now()]);
  await applyOption(videoId, 0);
  await startTest(videoId);
}

export async function startTest(videoId: string) {
  const test = await unfinished(videoId);
  if (!test || test.startedAt != null) return;
  const { rows } = await run("select * from videos where id = ?", [videoId]);
  const v = rows[0];
  if (v.visibility === "private" || v.status !== "ready" || v.published_at == null || cantTest(v)) return;
  const first = { title: test.options[0].title && (v.title as string), thumb: test.options[0].thumb && (v.thumb as string) };
  if (first.thumb) await copyThumb(videoId, first.thumb, optionFile(test.id, 0));
  await run("update ab_tests set started_at = ?, options = ?, used = 0 where id = ?", [Date.now(), JSON.stringify([first, ...test.options.slice(1)]), test.id]);
}

export async function applyOption(videoId: string, option: number) {
  const test = await latest(videoId);
  const o = test?.options[option];
  if (!test || !o) return;
  if (o.thumb && !AUTO.test(o.thumb)) await copyThumb(videoId, optionFile(test.id, option), "custom");
  await run("update videos set title = coalesce(?, title), thumb = coalesce(?, thumb), updated_at = ? where id = ?", [o.title, o.thumb, Date.now(), videoId]);
  await run("update ab_tests set used = ? where id = ?", [option, test.id]);
  await indexVideo(videoId);
}

export async function endTest(videoId: string, result: AbResult, winner: number | null = null) {
  const test = await unfinished(videoId);
  if (!test) return;
  if (test.startedAt == null) return void (await run("delete from ab_tests where id = ?", [test.id]));
  await run("update ab_tests set ended_at = ?, result = ?, winner = ? where id = ?", [Date.now(), result, winner, test.id]);
  if (winner) await applyOption(videoId, winner);
}

export async function detailsChanged(videoId: string) {
  const test = await latest(videoId);
  if (test?.startedAt == null) return;
  if (test.endedAt == null) await endTest(videoId, "stopped");
  await run("update ab_tests set used = null where id = ?", [test.id]);
}

async function measure(test: Test): Promise<Arm[]> {
  const { rows } = await run(
    `with seen as materialized (select coalesce(user_id, viewer) viewer, created_at, watch_seconds from video_views
       where video_id = ? and created_at between ? and ? and coalesce(source, '') != 'ad')
     select b.option, coalesce(sum(s.watch_seconds), 0) seconds
     from ab_views b left join seen s on s.viewer = b.viewer and s.created_at >= b.first_at where b.test_id = ? group by b.viewer`,
    [test.videoId, test.startedAt ?? 0, test.endedAt ?? Date.now(), test.id],
  );
  return test.options.map((_, option) => {
    const seconds = rows.filter((r) => Number(r.option) === option).map((r) => Number(r.seconds));
    const mean = seconds.reduce((a, b) => a + b, 0) / (seconds.length || 1);
    return { viewers: seconds.length, mean, variance: seconds.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, seconds.length - 1) };
  });
}

function shares(arms: Arm[]) {
  const total = arms.reduce((a, b) => a + b.mean, 0);
  return arms.map((a) => (total ? a.mean / total : null));
}

function leader(arms: Arm[], sigmas: number) {
  const best = arms.reduce((a, b) => (b.mean > a.mean ? b : a));
  const sure = arms.every((a) => a === best || (best.mean - a.mean) / Math.sqrt(best.variance / best.viewers + a.variance / a.viewers) > sigmas);
  return sure ? arms.indexOf(best) : null;
}

export async function settleTests(now = Date.now()) {
  const { rows } = await run("select t.*, v.is_short, v.made_for_kids, v.age_restricted from ab_tests t join videos v on v.id = t.video_id where t.ended_at is null");
  for (const r of rows) {
    const test = toTest(r);
    if (test.startedAt == null) {
      await startTest(test.videoId);
      continue;
    }
    if (cantTest(r)) {
      await endTest(test.videoId, "stopped");
      continue;
    }
    const arms = await measure(test);
    const enough = arms.every((a) => a.viewers >= ENOUGH);
    const over = now >= test.startedAt + LENGTH;
    const best = enough ? leader(arms, over ? (arms.length > 2 ? 2.24 : 1.96) : 3.5) : null;
    if (best != null) await endTest(test.videoId, "winner", best);
    else if (over) {
      const share = shares(arms).map((s) => s ?? 0);
      await endTest(test.videoId, enough && Math.max(...share) - Math.min(...share) < 0.05 ? "same" : "inconclusive");
    }
  }
}

export async function abReport(videoId: string): Promise<AbTest | null> {
  const test = await latest(videoId);
  if (!test) return null;
  const arms = await measure(test);
  const share = shares(arms);
  const { id, kind, used, startedAt, endedAt, result, winner } = test;
  return {
    id,
    kind,
    used,
    startedAt,
    endedAt,
    result,
    winner,
    options: test.options.map((o, i) => ({ ...o, image: o.thumb && `/api/upload/${videoId}/thumb/${optionFile(id, i)}`, viewers: arms[i].viewers, share: share[i] })),
    endsAt: startedAt && startedAt + LENGTH,
  };
}
