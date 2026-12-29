"use server";

import { redirect } from "next/navigation";
import { checkPassword, findLogin, normalizeEmail } from "../auth";
import { run } from "../db";
import { currentSession, recentlyVerified, setPassword } from "../google";
import { ownPath } from "../leave";
import { normalizePhone } from "../phone";
import { sendCode, spendTicket, ticketOwner } from "../recovery";
import { loginViewer as viewer } from "../session";

const HOME = "/myaccount";

async function account() {
  return (await viewer()) ?? redirect(`/signin?next=${HOME}`);
}

async function verified(path: string) {
  const me = await account();
  if (!(await recentlyVerified())) redirect(`/signin/challenge?${new URLSearchParams({ next: path })}`);
  return me;
}

export async function confirmPassword(password: string, next: string) {
  const me = await account();
  const login = await findLogin(me.email);
  if (!login || !(await checkPassword(password, login.passwordHash))) return { error: "Wrong password. Try again or click Forgot password to reset it." };
  await run("update sessions set verified_at = ? where id = ?", [Date.now(), await currentSession()]);
  redirect(ownPath(next));
}

export async function saveName(first: string, last: string) {
  const me = await account();
  if (!first.trim()) return { error: "Enter first name" };
  await run("update users set first_name = ?, last_name = ? where id = ?", [first.trim().slice(0, 60), last.trim().slice(0, 60), me.id]);
  redirect(`${HOME}/personal-info`);
}

export async function saveBirthday(year: number, month: number, day: number) {
  const me = await account();
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || year < 1900 || date.getTime() > Date.now()) return { error: "Enter a valid birthday" };
  await run("update users set birthday = ?1 where ?2 in (id, brand_of)", [date.toISOString().slice(0, 10), me.id]);
  redirect(`${HOME}/personal-info`);
}

export async function saveGender(gender: string) {
  const me = await account();
  const text = gender.trim().slice(0, 40);
  if (!text) return { error: "Please select your gender" };
  await run("update users set gender = ?1 where ?2 in (id, brand_of)", [text, me.id]);
  redirect(`${HOME}/personal-info`);
}

export async function changePassword(password: string) {
  const me = await verified(`${HOME}/password`);
  if (password.length < 8) return { error: "Use 8 characters or more for your password" };
  const login = await findLogin(me.email);
  if (login && (await checkPassword(password, login.passwordHash))) return { error: "Choose a password that you haven't already used with this account" };
  await setPassword(me.id, password, await currentSession());
  redirect(`${HOME}/security`);
}

const FIELDS = {
  phone: { column: "phone", clean: normalizePhone, error: "Enter a valid phone number" },
  "recovery-email": { column: "recovery_email", clean: (v: string) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? normalizeEmail(v) : null), error: "Enter a valid email address" },
};

export type ContactField = keyof typeof FIELDS;

export async function sendContactCode(field: ContactField, value: string) {
  const me = await verified(`${HOME}/${field}`);
  const clean = FIELDS[field].clean(value);
  if (!clean) return { error: FIELDS[field].error };
  if (clean === me.email) return { error: "Use an email that's different from your Google Account email" };
  const sent = await sendCode(me.id, clean);
  return sent ? { ...sent, about: clean } : { error: "Too many attempts. Try again later." };
}

export async function saveContact(field: ContactField, value: string, id: string, ticket: string) {
  const me = await verified(`${HOME}/${field}`);
  if ((await ticketOwner(id, ticket, value))?.id !== me.id || !(await spendTicket(id))) return { error: "This code no longer works. Get a new one." };
  await run(`update users set ${FIELDS[field].column} = ? where id = ?`, [value, me.id]);
  redirect(`${HOME}/security`);
}

export async function removeContact(field: ContactField) {
  const me = await verified(`${HOME}/${field}`);
  await run(`update users set ${FIELDS[field].column} = null where id = ?`, [me.id]);
  redirect(`${HOME}/security`);
}

export async function signOutDevice(id: string) {
  const me = await account();
  await run("delete from sessions where id = ? and user_id = ? and id != ?", [id, me.id, await currentSession()]);
}
