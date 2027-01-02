"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { access, DENIED } from "../access";
import { run } from "../db";
import { locked } from "../features";
import { earnProgress, eligible, partnership } from "../partner";
import { type Agreement, AGREEMENTS, type Payee, REAPPLY, RELINK } from "../partnerTypes";
import { REGION_CODES } from "../regions";

type Result = { error?: string };

export async function setEarnNotify(on: boolean) {
  const me = await access("edit");
  if (!me) return;
  await run("update channels set partner = ? where id = ? and (partner is null or partner = 'notify')", [on ? "notify" : null, me.channel.id]);
}

export async function applyToPartnerProgram(): Promise<Result> {
  const me = await access("manage");
  if (!me) return { error: DENIED };
  const lock = await locked(me.channel.id, "partner");
  if (lock) return lock;
  const now = Date.now();
  const { status, decidedAt, payee } = await partnership(me.channel.id);
  if (status === "partner" || status === "review") return {};
  if (status === "rejected" && now < (decidedAt ?? 0) + REAPPLY) return { error: "You can't apply again yet" };
  if (!eligible(await earnProgress(me.channel.id, now), "fan")) return { error: "Your channel isn't eligible yet" };
  await run("update channels set base_terms_at = coalesce(base_terms_at, ?), partner = ?, partner_applied_at = ? where id = ?", [now, payee ? "review" : null, now, me.channel.id]);
  refresh();
  return {};
}

export async function linkPayee(form: { type: string; name: string; country: string }): Promise<Result> {
  const me = await access("manage");
  if (!me) return { error: DENIED };
  const now = Date.now();
  const { status, payee, accepted } = await partnership(me.channel.id);
  if (!accepted.base) return { error: "Accept the base terms first" };
  if (payee && now < payee.linkedAt + RELINK) return { error: "You can only change your linked account once every 32 days" };
  const name = form.name.trim().slice(0, 100);
  if (!name) return { error: "Enter a payee name" };
  if (!REGION_CODES.includes(form.country)) return { error: "Choose a country or region" };
  const { rows } = await run("select coalesce(brand_of, id) owner from users where id = ?", [me.ownerId]);
  const digits = BigInt(`0x${createHash("sha256").update(`${rows[0].owner} ${name.toLowerCase()}`).digest("hex").slice(0, 13)}`);
  const next: Payee = { id: `pub-${String(digits).padStart(16, "0")}`, type: form.type === "business" ? "business" : "individual", name, country: form.country, linkedAt: now };
  await run("update channels set payee = ? where id = ?", [JSON.stringify(next), me.channel.id]);
  if (!status) await run("update channels set partner = 'review', partner_applied_at = ? where id = ?", [now, me.channel.id]);
  refresh();
  return {};
}

export async function acceptModule(kind: Agreement): Promise<Result> {
  const me = await access("manage");
  if (!me) return { error: DENIED };
  if (!Object.hasOwn(AGREEMENTS, kind) || kind === "base") return { error: "That module isn't available" };
  const now = Date.now();
  if ((await partnership(me.channel.id)).status !== "partner") return { error: "Join the YouTube Partner Program first" };
  if (kind !== "commerce" && !eligible(await earnProgress(me.channel.id, now), "ads")) return { error: "Your channel isn't eligible for ads revenue sharing yet" };
  await run(`update channels set ${kind}_terms_at = coalesce(${kind}_terms_at, ?) where id = ?`, [now, me.channel.id]);
  refresh();
  return {};
}

export async function loadAgreements() {
  const me = await access("view");
  if (!me) return [];
  const { accepted } = await partnership(me.channel.id);
  return (Object.keys(AGREEMENTS) as Agreement[]).flatMap((kind) => (accepted[kind] ? [{ kind, at: accepted[kind] }] : []));
}
