"use server";

import { refresh } from "next/cache";
import { run } from "../db";
import { inviteToFamily, joinFamily } from "../family";
import { loginViewer, type Viewer } from "../session";

type Result = { error: string } | { ok: true };

async function asMe(act: (me: Viewer) => Promise<Result>): Promise<Result> {
  const me = await loginViewer();
  if (!me) return { error: "Sign in to continue" };
  const result = await act(me);
  refresh();
  return result;
}

const remove = async (where: string, args: string[]): Promise<Result> => {
  await run(`delete from family_members where ${where}`, args);
  return { ok: true };
};

export async function sendFamilyInvite(email: string) {
  return asMe((me) => inviteToFamily(me, String(email)));
}

export async function answerFamilyInvite(ownerId: string, join: boolean) {
  const owner = String(ownerId);
  return asMe((me) => (join ? joinFamily(me, owner) : remove("owner_id = ? and user_id = ? and joined_at is null", [owner, me.id])));
}

export async function removeFromFamily(userId: string) {
  return asMe((me) => remove("owner_id = ? and user_id = ?", [me.id, String(userId)]));
}

export async function leaveFamily() {
  return asMe((me) => remove("user_id = ? and joined_at is not null", [me.id]));
}
