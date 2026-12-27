"use server";

import { refresh } from "next/cache";
import { access, DENIED } from "../access";
import { batch, placeholders, run } from "../db";
import { newId } from "../ids";
import { parseReport, reportParams } from "../insightTypes";

const MAX = { reports: 50, groups: 200, items: 500 };

async function mine() {
  const me = await access("view");
  if (!me) throw new Error(DENIED);
  return me.channel.id;
}

export async function liveSubscribers() {
  const { rows } = await run("select subscriber_count n from channels where id = ?", [await mine()]);
  return Number(rows[0].n);
}

export async function saveReport(name: string, query: string) {
  const channelId = await mine();
  const title = name.trim().slice(0, 100);
  if (!title) return { error: "Enter a name" };
  const { rows } = await run("select count(*) n from insight_reports where channel_id = ?", [channelId]);
  if (Number(rows[0].n) >= MAX.reports) return { error: `You can save up to ${MAX.reports} reports` };
  const clean = reportParams(parseReport(Object.fromEntries(new URLSearchParams(query))));
  await run("insert into insight_reports (id, channel_id, name, query, created_at) values (?, ?, ?, ?, ?)", [newId(), channelId, title, clean, Date.now()]);
  refresh();
  return { ok: true as const };
}

export async function unsaveReport(id: string) {
  await run("delete from insight_reports where id = ? and channel_id = ?", [id, await mine()]);
  refresh();
}

export async function saveGroup(id: string | null, name: string, videoIds: string[]) {
  const channelId = await mine();
  const title = name.trim().slice(0, 100);
  if (!title) return { error: "Enter a name for your group" };
  const wanted = [...new Set(videoIds)].slice(0, MAX.items);
  if (!wanted.length) return { error: "Select at least one video" };
  if (id) {
    const { rowsAffected } = await run("update insight_groups set name = ? where id = ? and channel_id = ?", [title, id, channelId]);
    if (!rowsAffected) return { error: "This group doesn't exist anymore" };
  } else {
    const { rows } = await run("select count(*) n from insight_groups where channel_id = ?", [channelId]);
    if (Number(rows[0].n) >= MAX.groups) return { error: `You can create up to ${MAX.groups} groups` };
  }
  const group = id ?? newId();
  await batch([
    ...(id ? [{ sql: "delete from insight_group_items where group_id = ?", args: [group] }] : [{ sql: "insert into insight_groups (id, channel_id, name, created_at) values (?, ?, ?, ?)", args: [group, channelId, title, Date.now()] }]),
    { sql: `insert into insight_group_items (group_id, video_id) select ?, id from videos where channel_id = ? and id in (${placeholders(wanted.length)})`, args: [group, channelId, ...wanted] },
  ]);
  refresh();
  return { ok: true as const, id: group };
}

export async function deleteGroup(id: string) {
  await run("delete from insight_groups where id = ? and channel_id = ?", [id, await mine()]);
  refresh();
}
