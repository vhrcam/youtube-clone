import "server-only";
import { run } from "./db";
import { newId } from "./ids";
import { publish } from "./live";

export type LiveGoal = { id: string; target: number; raised: number; label: string };

export async function currentGoal(videoId: string): Promise<LiveGoal | null> {
  const { rows } = await run(
    `select g.id, g.target, g.label,
       (select coalesce(sum(p.amount), 0) from purchases p where p.video_id = g.video_id and p.kind in ('super_chat', 'super_sticker') and p.created_at >= g.created_at) raised
     from live_goals g where g.video_id = ? and g.ended_at is null order by g.created_at desc limit 1`,
    [videoId],
  );
  const r = rows[0];
  return r ? { id: r.id as string, target: Number(r.target), raised: Number(r.raised), label: r.label as string } : null;
}

export async function shareGoal(videoId: string) {
  const goal = await currentGoal(videoId);
  if (goal) publish(`live:${videoId}`, "goal", goal);
}

export async function endGoal(videoId: string) {
  const { rowsAffected } = await run("update live_goals set ended_at = ? where video_id = ? and ended_at is null", [Date.now(), videoId]);
  if (rowsAffected) publish(`live:${videoId}`, "goal", null);
}

export async function startGoal(videoId: string, target: number, label: string) {
  await endGoal(videoId);
  await run("insert into live_goals (id, video_id, target, label, created_at) values (?, ?, ?, ?, ?)", [newId(), videoId, target, label, Date.now()]);
  await shareGoal(videoId);
}
