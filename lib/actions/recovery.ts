"use server";

import { checkPassword, startSession } from "../auth";
import { setPassword } from "../google";
import { ownPath } from "../leave";
import { maskEmail, maskPhone } from "../phone";
import { accountFor, accountsNamed, checkCode, sendCode, spendTicket, ticketOwner } from "../recovery";

const TOO_MANY = "Too many attempts. Try again later.";
const EXPIRED = "This code no longer works. Get a new one.";

export async function recoveryWays(login: string) {
  const account = await accountFor(login);
  if (!account) return { error: "Couldn't find your Google Account" };
  return {
    ways: [
      { kind: "email" as const, to: maskEmail(account.recoveryEmail ?? account.email) },
      ...(account.phone ? [{ kind: "phone" as const, to: maskPhone(account.phone) }] : []),
    ],
  };
}

export async function sendRecoveryCode(login: string) {
  const account = await accountFor(login);
  return (account && (await sendCode(account.id))) || { error: TOO_MANY };
}

export async function accountNamed(contact: string, first: string, last: string) {
  return (await accountsNamed(contact, first, last)).length > 0;
}

export async function sendFinderCode(contact: string, first: string, last: string) {
  const [account] = await accountsNamed(contact, first, last);
  return (account && (await sendCode(account.id))) || { error: TOO_MANY };
}

export async function confirmCode(id: string, code: string, about = "") {
  const result = await checkCode(id, code.replace(/\D/g, ""), about);
  return "ticket" in result ? { ticket: result.ticket } : { error: result.error === "wrong" ? "Wrong code. Try again." : EXPIRED };
}

export async function foundAccounts(id: string, ticket: string, contact: string, first: string, last: string) {
  const [owner, accounts] = await Promise.all([ticketOwner(id, ticket), accountsNamed(contact, first, last)]);
  if (!accounts.some((a) => a.id === owner?.id)) return [];
  await spendTicket(id);
  return accounts.map((a) => ({ email: a.email, name: a.name, avatar: a.avatar }));
}

export async function resetPassword(id: string, ticket: string, password: string, next: string, add: boolean) {
  const account = await ticketOwner(id, ticket);
  if (!account) return { error: EXPIRED };
  if (password.length < 8) return { error: "Use 8 characters or more for your password" };
  if (await checkPassword(password, account.passwordHash)) return { error: "Choose a password that you haven't already used with this account" };
  if (!(await spendTicket(id))) return { error: EXPIRED };
  await setPassword(account.id, password);
  await startSession(account.id, account.theme, add);
  return { next: ownPath(next) };
}
