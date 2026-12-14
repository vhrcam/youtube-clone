"use server";

import { recordSearch as record, removeSearch as remove } from "../search";
import { viewer } from "../session";

export async function recordSearch(q: string) {
  const me = await viewer();
  if (me) await record(me.id, q);
}

export async function removeSearch(q: string) {
  const me = await viewer();
  if (me) await remove(me.id, q);
}
