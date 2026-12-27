"use server";

import { run } from "../db";
import { publishIfReady, studioVideo } from "../studio";

export async function bulkVisibility(ids: string[], visibility: "public" | "unlisted" | "private") {
  if (!["public", "unlisted", "private"].includes(visibility)) return { ok: false as const };
  for (const id of ids.slice(0, 200)) {
    if (!(await studioVideo(id))) continue;
    await run("update videos set visibility = ?, draft = 0, scheduled_at = null, updated_at = ? where id = ?", [visibility, Date.now(), id]);
    if (visibility === "public") await publishIfReady(id);
  }
  return { ok: true as const };
}
