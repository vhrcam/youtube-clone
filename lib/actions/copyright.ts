"use server";

import { access, DENIED } from "../access";
import { channelMatches, giveBack, reportable, takeDown, tell } from "../copyright";
import { type Address, addressDone, type Contact, type Counter, letter, MATCH_LIMIT, type RemovalForm, sameName, type Work, WORKS } from "../copyrightTypes";
import { run } from "../db";
import { newId } from "../ids";
import { videoIdFrom } from "../links";
import { REGION_CODES } from "../regions";
import { startScheduler, studioVideo } from "../studio";

const DAY = 86_400_000;
const clean = (text: string, max = 200) => text.trim().slice(0, max);

function address(a: Address): Address {
  const { name, email, phone, street, city, state, zip } = a;
  return { name: clean(name), email: clean(email), phone: clean(phone, 40), country: REGION_CODES.includes(a.country) ? a.country : "", street: clean(street), city: clean(city), state: clean(state), zip: clean(zip, 20) };
}

function checkWork(w: Work, duration: number): Work | null {
  const title = clean(w.title);
  if (!(w.type in WORKS) || !title) return null;
  const timed = w.from != null && w.to != null && w.from >= 0 && w.to > w.from && w.from < duration;
  return { type: w.type, title, link: clean(w.link, 500), from: timed ? Math.floor(w.from!) : null, to: timed ? Math.min(Math.ceil(w.to!), Math.ceil(duration)) : null };
}

export async function setArchived(ids: string[], archived: boolean) {
  const me = await access("edit");
  if (!me) return;
  const [to, from] = archived ? ["archived", "new"] : ["new", "archived"];
  await run("update copyright_matches set status = ? where channel_id = ? and status = ? and id in (select value from json_each(?))", [to, me.channel.id, from, JSON.stringify(ids.slice(0, MATCH_LIMIT))]);
}

export async function contactChannels(ids: string[]) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  for (const m of await channelMatches(me.channel.id, "new", { ids: ids.slice(0, MATCH_LIMIT) })) {
    await run("insert into copyright_messages (id, channel_id, video_id, text, created_at) values (?, ?, ?, ?, ?)", [newId(), me.channel.id, m.match.id, letter(me.channel.name, m.match.title, m.original.title), Date.now()]);
    await tell(m.match.channel.id, "copyright_message", me.channel.id, m.match.id);
  }
  return {};
}

export async function findReported(link: string) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const id = videoIdFrom(link);
  return id ? reportable(id, me.channel.id) : { error: "Enter a link to a YouTube video" };
}

export async function requestRemoval(form: RemovalForm) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const contact: Contact = { ...address(form.contact), owner: clean(form.contact.owner) };
  if (!contact.owner || !addressDone(contact)) return { error: "Fill in all required contact info" };
  if (!form.agreed) return { error: "Agree to the statements to continue" };
  if (!sameName(form.signature, contact.name)) return { error: "Your signature must match your full legal name" };
  const now = Date.now();
  let sent = 0;
  for (const { id, work, originalId } of form.videos.slice(0, MATCH_LIMIT)) {
    const video = await reportable(id, me.channel.id);
    if ("error" in video) continue;
    const checked = checkWork(work, video.duration);
    if (!checked) continue;
    const original = originalId ? await studioVideo(originalId) : null;
    const requestId = newId();
    const { rows } = await run(
      `insert into removal_requests (id, channel_id, uploader_id, video_id, original_id, title, work, contact, prevent, removal_at, created_at)
       select ?, ?, channel_id, id, ?, title, ?, ?, ?, ?, ? from videos where id = ? returning uploader_id`,
      [requestId, me.channel.id, (original?.id as string | undefined) ?? null, JSON.stringify(checked), JSON.stringify(contact), form.prevent ? 1 : 0, form.timing === "notice" ? now + 7 * DAY : now, now, id],
    );
    await run("update copyright_matches set status = 'requested' where channel_id = ? and match_id = ?", [me.channel.id, id]);
    await (form.timing === "now" ? takeDown(requestId) : tell(rows[0].uploader_id, "copyright_notice", me.channel.id, id));
    sent++;
  }
  startScheduler();
  return sent ? { sent } : { error: "None of these videos can be removed" };
}

async function mine(id: string) {
  const me = await access("edit");
  return Boolean(me && (await run("select 1 from removal_requests where id = ? and channel_id = ?", [id, me.channel.id])).rows.length);
}

export async function retractRequest(id: string) {
  if (!(await mine(id))) return { error: DENIED };
  await giveBack(id, "retracted");
  return {};
}

export async function stopPreventing(id: string) {
  if (await mine(id)) await run("update removal_requests set prevent = 0 where id = ?", [id]);
}

function businessDays(from: number, days: number) {
  const d = new Date(from);
  while (days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() % 6) days--;
  }
  return d.getTime();
}

async function againstMe(id: string) {
  const { rows } = await run("select video_id from removal_requests where id = ?", [id]);
  return Boolean(rows[0]?.video_id && (await studioVideo(rows[0].video_id as string)));
}

export async function sendCounter(ids: string[], form: Address & { reason: string; agreed: boolean; signature: string }) {
  const contact = address(form);
  const reason = clean(form.reason, 2000);
  if (!addressDone(contact)) return { error: "Fill in all required contact info" };
  if (!reason) return { error: "Tell us why the video shouldn't have been removed" };
  if (!form.agreed) return { error: "Agree to the statements to continue" };
  if (!sameName(form.signature, contact.name)) return { error: "Your signature must match your full legal name" };
  const at = Date.now();
  const counter: Counter = { ...contact, reason, at, due: businessDays(at, 10) };
  for (const id of ids) {
    if (!(await againstMe(id))) continue;
    const { rows } = await run("update removal_requests set status = 'countered', counter = ? where id = ? and status = 'removed' returning channel_id, uploader_id, video_id", [JSON.stringify(counter), id]);
    if (rows[0]) await tell(rows[0].channel_id, "copyright_counter", rows[0].uploader_id, rows[0].video_id);
  }
  startScheduler();
  return {};
}

export async function cancelCounter(id: string) {
  if (await againstMe(id)) await run("update removal_requests set status = 'removed', counter = null where id = ? and status = 'countered'", [id]);
}

export async function finishSchool() {
  const me = await access("edit");
  if (me) await run("update channels set copyright_school = ? where id = ?", [Date.now(), me.channel.id]);
}
