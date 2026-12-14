"use server";

import { run } from "../db";
import { viewer } from "../session";
import { SETTINGS, type Setting } from "../settings";

export async function saveSetting(key: Setting, value: boolean) {
  const me = await viewer();
  if (!me || !SETTINGS.includes(key)) return;
  await run(`update users set ${key} = ? where id = ?`, [value ? 1 : 0, me.id]);
}
