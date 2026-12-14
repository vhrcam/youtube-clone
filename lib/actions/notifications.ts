"use server";

import { run } from "../db";
import { viewer } from "../session";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user.id;
}

export async function markAllSeen() {
  await run("update notifications set seen_at = ? where user_id = ? and seen_at is null", [Date.now(), await me()]);
}

export async function markRead(id: string) {
  await run("update notifications set read_at = coalesce(read_at, ?), seen_at = coalesce(seen_at, ?) where id = ? and user_id = ?", [Date.now(), Date.now(), id, await me()]);
}

export async function hideNotification(id: string) {
  await run("delete from notifications where id = ? and user_id = ?", [id, await me()]);
}
