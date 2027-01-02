import "server-only";
import { copyFile } from "node:fs/promises";
import { type AbKind, type AbOption, type AbResult, AUDIENCES, optionFile, type Test, toTest } from "./abTests";
import { run } from "./db";
import { newId } from "./ids";
import { videoDir } from "./media";
import path from "./path";
import { indexVideo } from "./videos";

// The share is of watch time in an A/B test, and of the last day's impressions for dynamic thumbnails.
export type AbTest = Omit<Test, "videoId" | "options" | "chances"> & {
  options: (AbOption & { image: string | null; share: number | null })[];
  endsAt: number | null;
  gain: number | null;
};

type Arm = { viewers: number; mean: number; variance: number };

const DAY = 86_400_000;
const LENGTH = 14 * DAY;
const MEMORY = 28 * DAY;
const ENOUGH = 100;
const ENOUGH_IMPRESSIONS = 30_000;
const LEAST_CHANCE = 0.05;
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
  if (v.is_short) return "Experiments aren't available for Shorts";
  if (v.made_for_kids) return "Experiments aren't available for videos made for kids";
  if (v.age_restricted) return "Experiments aren't available for age-restricted videos";
  if (v.live === "live" || v.live === "upcoming") return "You can start an experiment after your live stream ends";
  if (v.premiere_at != null && Number(v.premiere_at) + Number(v.duration) * 1000 > now) return "You can start an experiment after your Premiere ends";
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

function arm(seconds: number[]): Arm {
  const mean = seconds.reduce((a, b) => a + b, 0) / (seconds.length || 1);
  return { viewers: seconds.length, mean, variance: seconds.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, seconds.length - 1) };
}

async function measure(test: Test): Promise<Arm[]> {
  const { rows } = await run(
    `with seen as materialized (select coalesce(user_id, viewer) viewer, created_at, watch_seconds from video_views
       where video_id = ? and created_at between ? and ? and coalesce(source, '') != 'ad')
     select b.option, coalesce(sum(s.watch_seconds), 0) seconds
     from ab_views b left join seen s on s.viewer = b.viewer and s.created_at >= b.first_at where b.test_id = ? group by b.viewer`,
    [test.videoId, test.startedAt ?? 0, test.endedAt ?? Date.now(), test.id],
  );
  return test.options.map((_, option) => arm(rows.filter((r) => Number(r.option) === option).map((r) => Number(r.seconds))));
}

function shares(arms: Arm[]) {
  const total = arms.reduce((a, b) => a + b.mean, 0);
  return arms.map((a) => (total ? a.mean / total : null));
}

const distance = (a: Arm, b: Arm) => (a.mean - b.mean) / Math.sqrt(a.variance / a.viewers + b.variance / b.viewers);

function leader(arms: Arm[], sigmas: number) {
  const best = arms.reduce((a, b) => (b.mean > a.mean ? b : a));
  return arms.every((a) => a === best || distance(best, a) > sigmas) ? arms.indexOf(best) : null;
}

// What each viewer watched after they were shown an option, credited to the last one they saw.
async function watched(test: Test, since: number) {
  const { rows } = await run(
    `with credited as materialized (select w.watch_seconds,
         (select s.rowid from dynamic_shows s where s.test_id = ? and s.viewer = coalesce(w.user_id, w.viewer) and s.at <= w.created_at order by s.at desc limit 1) show
       from video_views w where w.video_id = ? and w.created_at >= ? and coalesce(w.source, '') != 'ad')
     select s.viewer, s.audience, s.option, coalesce(sum(c.watch_seconds), 0) seconds
     from dynamic_shows s left join credited c on c.show = s.rowid where s.test_id = ? and s.at >= ? group by s.viewer, s.audience, s.option`,
    [test.id, test.videoId, since, test.id, since],
  );
  return rows.map((r) => ({ viewer: r.viewer as string, audience: r.audience as string, option: Number(r.option), seconds: Number(r.seconds) }));
}

const wobble = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

// How often each option would win if we measured again. Every option keeps a small chance, so it can come back when viewers change.
function chances(arms: Arm[]) {
  const viewers = arms.reduce((n, a) => n + a.viewers, 0) || 1;
  const mean = arms.reduce((n, a) => n + a.mean * a.viewers, 0) / viewers;
  const spread = Math.sqrt(arms.reduce((n, a) => n + a.variance * a.viewers, 0) / viewers) || 1;
  const wins = arms.map(() => 0);
  for (let i = 0; i < 2000; i++) {
    const again = arms.map((a) => (a.mean * a.viewers + mean * 5) / (a.viewers + 5) + (spread / Math.sqrt(a.viewers + 5)) * wobble());
    wins[again.indexOf(Math.max(...again))]++;
  }
  return wins.map((w) => LEAST_CHANCE + (1 - LEAST_CHANCE * arms.length) * (w / 2000));
}

async function tune(test: Test, now: number) {
  const rows = await watched(test, now - MEMORY);
  const next = AUDIENCES.map((audience) => [audience, chances(test.options.map((_, option) => arm(rows.filter((r) => r.audience === audience && r.option === option).map((r) => r.seconds))))]);
  await run("update ab_tests set chances = ? where id = ?", [JSON.stringify(Object.fromEntries(next)), test.id]);
}

async function dynamicReport(test: Test) {
  const now = test.endedAt ?? Date.now();
  const [{ rows }, seconds] = await Promise.all([
    run("select option, count(*) shows, sum(at >= ?) recent from dynamic_shows where test_id = ? and audience != 'control' group by option", [now - DAY, test.id]),
    watched(test, 0),
  ]);
  const count = (key: "shows" | "recent") => test.options.map((_, i) => Number(rows.find((r) => Number(r.option) === i)?.[key] ?? 0));
  const recent = count("recent");
  const total = recent.reduce((a, b) => a + b, 0);
  const [control, served] = [true, false].map((same) =>
    arm([...Map.groupBy(seconds.filter((r) => (r.audience === "control") === same), (r) => r.viewer).values()].map((own) => own.reduce((n, r) => n + r.seconds, 0))),
  );
  const ready = now - (test.startedAt ?? now) >= DAY || count("shows").reduce((a, b) => a + b, 0) >= ENOUGH_IMPRESSIONS;
  const sure = ready && Math.min(control.viewers, served.viewers) >= ENOUGH && Math.abs(distance(served, control)) > 1.96;
  return { share: recent.map((n) => (total ? n / total : null)), gain: sure && control.mean ? served.mean / control.mean - 1 : null };
}

export async function stopTest(videoId: string) {
  const test = await unfinished(videoId);
  if (!test) return;
  const share = test.kind === "dynamic" ? (await dynamicReport(test)).share.map((s) => s ?? 0) : null;
  await endTest(videoId, "stopped", share && share.indexOf(Math.max(...share)));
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
    if (test.kind === "dynamic") {
      await tune(test, now);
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
  const { share, gain } = test.kind === "dynamic" ? await dynamicReport(test) : { share: shares(await measure(test)), gain: null };
  const { id, kind, used, startedAt, endedAt, result, winner } = test;
  return {
    id,
    kind,
    used,
    startedAt,
    endedAt,
    result,
    winner,
    options: test.options.map((o, i) => ({ ...o, image: o.thumb && `/api/upload/${videoId}/thumb/${optionFile(id, i)}`, share: share[i] })),
    endsAt: startedAt && startedAt + LENGTH,
    gain,
  };
}
