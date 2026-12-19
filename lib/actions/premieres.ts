"use server";

import { run } from "../db";
import { viewer } from "../session";

export async function setPremiereReminder(videoId: string, on: boolean) {
  const me = await viewer();
  if (!me) return { error: "Sign in to get a reminder" };
  const { rows } = await run("select premiere_at, live from videos where id = ? and visibility = 'public'", [videoId]);
  if (rows[0]?.live !== "upcoming" && Number(rows[0]?.premiere_at ?? 0) <= Date.now()) return { error: "This premiere has already started" };
  if (on) await run("insert or ignore into premiere_reminders (user_id, video_id, created_at) values (?, ?, ?)", [me.id, videoId, Date.now()]);
  else await run("delete from premiere_reminders where user_id = ? and video_id = ?", [me.id, videoId]);
  return { on };
}
