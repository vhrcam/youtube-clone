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

export const DOWNLOAD_QUALITIES = [
  ["ask", "Ask each time"],
  ["1080", "Full HD (1080p)"],
  ["720", "High (720p)"],
  ["360", "Medium (360p)"],
  ["144", "Low (144p)"],
] as const;

export type DownloadQuality = (typeof DOWNLOAD_QUALITIES)[number][0];

export async function downloadQuality(userId: string): Promise<DownloadQuality> {
  const { rows } = await run("select download_quality from users where id = ?", [userId]);
  const q = rows[0]?.download_quality as string | undefined;
  return DOWNLOAD_QUALITIES.some(([k]) => k === q) ? (q as DownloadQuality) : "ask";
}
