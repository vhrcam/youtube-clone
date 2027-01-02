"use server";

import { access, DENIED } from "../access";
import { run } from "../db";
import { standing } from "../features";
import { fullPhone } from "../phone";
import { checkCode, sendCode, spendTicket, ticketOwner } from "../recovery";

const YEAR = 365 * 86_400_000;
const CHANNELS_A_YEAR = 2;
const OLD = "This code no longer works. Get a new one.";

export async function loadStanding() {
  const me = await access("view");
  return me && standing(me.channel.id);
}

export async function sendPhoneCode(country: string, number: string) {
  const me = await access("own");
  if (!me) return { error: DENIED };
  const phone = fullPhone(country, number);
  if (!phone) return { error: "Enter a valid phone number" };
  const { rows } = await run("select count(*) n from channels where phone = ? and phone_at > ? and id != ?", [phone, Date.now() - YEAR, me.channel.id]);
  if (Number(rows[0].n) >= CHANNELS_A_YEAR) return { error: "This phone number has already created the maximum number of accounts" };
  const sent = await sendCode(me.id, phone);
  return sent ? { ...sent, phone } : { error: "Too many attempts. Try again later." };
}

export async function submitPhoneCode(id: string, code: string, phone: string): Promise<{ error?: string }> {
  const me = await access("own");
  if (!me) return { error: DENIED };
  const result = await checkCode(id, code.replace(/\D/g, ""), phone);
  if ("error" in result) return { error: result.error === "wrong" ? "Wrong code. Try again." : OLD };
  if ((await ticketOwner(id, result.ticket, phone))?.id !== me.id || !(await spendTicket(id))) return { error: OLD };
  await run("update channels set phone = ?, phone_at = ? where id = ?", [phone, Date.now(), me.channel.id]);
  return {};
}
