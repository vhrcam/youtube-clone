"use server";

import { run } from "../db";
import { viewer } from "../session";
import { DOWNLOAD_QUALITIES, type DownloadQuality, SETTINGS, type Setting } from "../settings";

export async function saveSetting(key: Setting, value: boolean) {
  const me = await viewer();
  if (!me || !SETTINGS.includes(key)) return;
  await run(`update users set ${key} = ? where id = ?`, [value ? 1 : 0, me.id]);
}

export async function saveDownloadQuality(quality: DownloadQuality) {
  const me = await viewer();
  if (!me || !DOWNLOAD_QUALITIES.some(([k]) => k === quality)) return;
  await run("update users set download_quality = ? where id = ?", [quality, me.id]);
}
