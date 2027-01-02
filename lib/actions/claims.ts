"use server";

import { access, DENIED } from "../access";
import { contentClaims, HOLD, payOut, release } from "../claims";
import { giveBack, lastContact, removedBy, tell, videoClaims } from "../copyright";
import { addressDone, type Dispute, isFullName, NO_ADDRESS, REASONS, sameName, tidyAddress } from "../copyrightTypes";
import { run } from "../db";
import { locked } from "../features";
import { optionsVideo, startScheduler, studioVideo } from "../studio";
import { BLOCKS, videoFiles } from "../videos";

const DAY = 86_400_000;
const CLOSED = "This claim has changed. Refresh the page to see its status.";

export async function loadClaims(videoId: string) {
  const [me, v] = await Promise.all([access("view"), studioVideo(videoId, "view")]);
  if (!me || !v) return null;
  const [content, { claims, letters }, blocked, contact] = await Promise.all([contentClaims(videoId), videoClaims(videoId), v.copyright === "blocked" ? removedBy(videoId) : null, lastContact(me.channel.id)]);
  return { video: optionsVideo(v), draft: Boolean(v.draft), hls: videoFiles(v).hls, editing: v.edit_status === "processing", content, claims, letters, blocked, contact: contact ?? { ...NO_ADDRESS, name: me.name, email: me.email } };
}

async function onMyVideo(id: string) {
  const { rows } = await run(`select k.*, ${BLOCKS} blocks, v.channel_id uploader_id from content_claims k join videos v on v.id = k.video_id where k.id = ?`, [id]);
  return rows[0] && (await studioVideo(rows[0].video_id as string)) ? rows[0] : null;
}

export async function sendDispute(id: string, { reason, text, signature, contact, agreed }: Dispute & { agreed: boolean }) {
  const claim = await onMyVideo(id);
  if (!claim) return { error: DENIED };
  const details = text.trim().slice(0, 2000);
  if (!(reason in REASONS) || !details) return { error: "Tell us why you're disputing this claim" };
  if (!agreed) return { error: "Agree to the statements to continue" };
  const from = contact ? tidyAddress(contact) : null;
  if (from && !addressDone(from)) return { error: "Fill in all required contact info" };
  if (from ? !sameName(signature, from.name) : !isFullName(signature)) return { error: from ? "Your signature must match your full legal name" : "Sign with your full legal name" };
  const before = from ? ["reinstated", ...(claim.blocks ? ["active"] : [])] : ["active"];
  const lock = from ? await locked(claim.uploader_id as string, "appeals") : null;
  if (lock) return { error: lock.error };
  const now = Date.now();
  const { rowsAffected } = await run("update content_claims set status = ?, due = ?, dispute = ? where id = ? and status in (select value from json_each(?))", [
    from ? "appealed" : "disputed",
    now + (from ? 7 : 30) * DAY,
    JSON.stringify({ reason, text: details, signature: signature.trim(), contact: from } satisfies Dispute),
    id,
    JSON.stringify(before),
  ]);
  if (!rowsAffected) return { error: CLOSED };
  await tell(claim.channel_id, from ? "copyright_appeal" : "copyright_dispute", claim.uploader_id, claim.video_id);
  startScheduler();
  return {};
}

export async function cancelAppeal(id: string) {
  const claim = await onMyVideo(id);
  if (!claim) return { error: DENIED };
  const { rowsAffected } = await run("update content_claims set status = 'canceled', due = null where id = ? and status = 'appealed'", [id]);
  if (!rowsAffected) return { error: CLOSED };
  const { rows } = await run("select id from removal_requests where video_id = ? and channel_id = ? and status = 'scheduled'", [claim.video_id, claim.channel_id]);
  for (const r of rows) await giveBack(r.id as string, "retracted");
  await payOut(claim.video_id as string);
  return {};
}

async function onMyWork(id: string) {
  const me = await access("edit");
  if (!me) return null;
  const { rows } = await run("select k.*, v.channel_id uploader_id from content_claims k join videos v on v.id = k.video_id where k.id = ? and k.channel_id = ?", [id, me.channel.id]);
  return rows[0] ?? null;
}

export async function releaseClaim(id: string) {
  if (!(await onMyWork(id))) return { error: DENIED };
  await release(id);
  return {};
}

export async function reinstateClaim(id: string) {
  const claim = await onMyWork(id);
  if (!claim) return { error: DENIED };
  const { rowsAffected } = await run("update content_claims set status = 'reinstated', due = ? where id = ? and status = 'disputed'", [Date.now() + HOLD, id]);
  if (!rowsAffected) return { error: CLOSED };
  await tell(claim.uploader_id, "copyright_claim_kept", claim.channel_id, claim.video_id);
  startScheduler();
  return {};
}
