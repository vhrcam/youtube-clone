import "server-only";
import { run } from "./db";

export const SETTINGS = [
  "notify_subscriptions",
  "notify_recommended",
  "notify_channel_activity",
  "notify_comment_activity",
  "notify_replies",
  "notify_mentions",
  "captions_always",
  "captions_auto",
  "inline_playback",
  "private_subscriptions",
  "private_playlists",
] as const;

export type Setting = (typeof SETTINGS)[number];
export type Settings = Record<Setting, boolean>;

export async function getSettings(userId: string): Promise<Settings> {
  const { rows } = await run(`select ${SETTINGS.join(", ")} from users where id = ?`, [userId]);
  const r = rows[0] ?? {};
  return Object.fromEntries(SETTINGS.map((k) => [k, Boolean(r[k])])) as Settings;
}
