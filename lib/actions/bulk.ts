"use server";

import { run } from "../db";
import { viewer } from "../session";
import { ownedVideo, publishIfReady } from "../studio";

export async function bulkVisibility(ids: string[], visibility: "public" | "unlisted" | "private") {
  const me = await viewer();
  if (!me || !["public", "unlisted", "private"].includes(visibility)) return { ok: false as const };
  for (const id of ids.slice(0, 200)) {
    if (!(await ownedVideo(id, me.id))) continue;
    await run("update videos set visibility = ?, scheduled_at = null, updated_at = ? where id = ?", [visibility, Date.now(), id]);
    if (visibility === "public") await publishIfReady(id);
  }
  return { ok: true as const };
}
