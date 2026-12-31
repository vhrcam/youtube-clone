"use server";

import { checkPassword, createUser, findLogin, normalizeEmail, startSession } from "@/lib/auth";
import { toBirthday } from "@/lib/birthday";
import { run } from "@/lib/db";
import { ownPath } from "@/lib/leave";

export async function lookupEmail(email: string) {
  const login = await findLogin(email);
  return login ? { ok: true as const } : { ok: false as const, error: "Couldn't find your account" };
}

export async function signIn(email: string, password: string, next: string, add = false) {
  const login = await findLogin(email);
  if (!login) return { error: "Couldn't find your account" };
  if (!(await checkPassword(password, login.passwordHash))) return { error: "Wrong password. Try again or click Forgot password to reset it." };
  await startSession(login.id, login.theme, add);
  return { next: ownPath(next) };
}

export async function emailTaken(email: string) {
  const { rows } = await run("select 1 from users where email = ?", [normalizeEmail(email)]);
  return rows.length > 0;
}

export async function signUp(form: { firstName: string; lastName: string; birthday: string; gender: string; email: string; password: string }, next: string, add = false) {
  const email = normalizeEmail(form.email);
  if (!form.firstName.trim()) return { error: "Enter first name" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address" };
  const [year, month, day] = form.birthday.split("-").map(Number);
  if (!toBirthday(year, month, day)) return { error: "Enter a valid birthday" };
  if (form.password.length < 8) return { error: "Use 8 characters or more for your password" };
  if (await emailTaken(email)) return { error: "That email is already in use. Try another." };
  const id = await createUser({ ...form, email, firstName: form.firstName.trim(), lastName: form.lastName.trim() });
  await startSession(id, "device", add);
  return { next: ownPath(next) };
}
