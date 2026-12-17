"use server";

import { notifyUploader, takeDown } from "../copyright";
import { run } from "../db";
import { viewer } from "../session";
import { startScheduler } from "../studio";

const WEEK = 7 * 86_400_000;

async function mine(id: string) {
  const me = await viewer();
  if (!me?.channel) return null;
  const { rows } = await run(
    `select m.id, m.status, m.match_id, m.original_id, m.prev_visibility from copyright_matches m join videos a on a.id = m.original_id
     where m.id = ? and a.channel_id = ?`,
    [id, me.channel.id],
  );
  return rows[0] ?? null;
}

export async function setArchived(id: string, archived: boolean) {
  const m = await mine(id);
  if (!m || (m.status !== "new" && m.status !== "archived")) return;
  await run("update copyright_matches set status = ? where id = ?", [archived ? "archived" : "new", id]);
}

export async function requestRemoval(id: string, timing: "notice" | "now") {
  const m = await mine(id);
  if (!m || (m.status !== "new" && m.status !== "archived")) return { error: "This match can't be removed" };
  await run("update copyright_matches set requested_at = ? where id = ?", [Date.now(), id]);
  if (timing === "now") {
    await takeDown(id);
    return {};
  }
  await run("update copyright_matches set status = 'scheduled', removal_at = ? where id = ?", [Date.now() + WEEK, id]);
  await notifyUploader(m.match_id as string, m.original_id as string, "copyright_notice");
  startScheduler();
  return {};
}

export async function retractRemoval(id: string) {
  const m = await mine(id);
  if (!m || (m.status !== "scheduled" && m.status !== "removed")) return;
  if (m.status === "removed") {
    await run("update videos set visibility = ?, updated_at = ? where id = ?", [m.prev_visibility ?? "public", Date.now(), m.match_id]);
  }
  await run("update copyright_matches set status = 'retracted' where id = ?", [id]);
}
