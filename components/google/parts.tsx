"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Actions, Field, NextButton, TextButton } from "@/components/auth/AuthCard";
import Avatar from "@/components/Avatar";
import { confirmCode } from "@/lib/actions/recovery";

const G = [
  ["#4285F4", "M39.2 24.45c0-1.55-.16-3.04-.43-4.45H20v8h10.73c-.45 2.53-1.86 4.68-4 6.11v5.05h6.5c3.78-3.48 5.97-8.62 5.97-14.71z"],
  ["#34A853", "M20 44c5.4 0 9.92-1.79 13.24-4.84l-6.5-5.05C24.95 35.3 22.67 36 20 36c-5.19 0-9.59-3.51-11.15-8.23h-6.7v5.2C5.43 39.51 12.18 44 20 44z"],
  ["#FABB05", "M8.85 27.77c-.4-1.19-.62-2.46-.62-3.77s.22-2.58.62-3.77v-5.2h-6.7C.78 17.73 0 20.77 0 24s.78 6.27 2.14 8.97l6.71-5.2z"],
  ["#E94235", "M20 12c2.93 0 5.55 1.01 7.62 2.98l5.76-5.76C29.92 5.98 25.39 4 20 4 12.18 4 5.43 8.49 2.14 15.03l6.7 5.2C10.41 15.51 14.81 12 20 12z"],
];

export function GoogleG() {
  return (
    <svg viewBox="0 0 40 48" className="size-12" aria-hidden>
      {G.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  );
}

const chip = "inline-flex h-8 max-w-full items-center gap-2 rounded-full border border-[#747775] py-0.5 pr-3 pl-0.5 text-sm font-medium dark:border-[#8e918f]";

export function AccountChip({ login, href }: { login: string; href?: string }) {
  const inside = (
    <>
      <Avatar src={null} name={login} size={24} />
      <span className="truncate">{login}</span>
    </>
  );
  return href ? (
    <Link href={href} className={`${chip} hover:bg-black/5 dark:hover:bg-white/5`}>
      {inside}
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
        <path d="M7 10l5 5 5-5z" />
      </svg>
    </Link>
  ) : (
    <span className={chip}>{inside}</span>
  );
}

export function ShowPassword({ show, onChange }: { show: boolean; onChange: (show: boolean) => void }) {
  return (
    <label className="mt-4 flex w-fit cursor-pointer items-center gap-4 text-sm">
      <input type="checkbox" checked={show} onChange={(e) => onChange(e.target.checked)} className="size-[18px] accent-[#0b57d0]" />
      Show password
    </label>
  );
}

export type Way = { kind: "email" | "phone"; to: string };
export type Sent = { id: string; code: string | null; about?: string };

type Steps = { way: Way; first?: Sent; onSend: () => Promise<Sent | { error: string }>; onDone: (id: string, ticket: string) => void | Promise<void>; onOther?: () => void };

export function CodeSteps({ way, first, onSend, onDone, onOther }: Steps) {
  const [sent, setSent] = useState<Sent | null>(first ?? null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const phone = way.kind === "phone";

  const send = () =>
    start(async () => {
      const result = await onSend();
      setCode("");
      if ("error" in result) return setError(result.error);
      setError(null);
      setSent(result);
    });

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sent) return send();
    if (!code.trim()) return setError("Enter a code");
    start(async () => {
      const result = await confirmCode(sent.id, code, sent.about);
      if (result.ticket) await onDone(sent.id, result.ticket);
      else setError(result.error ?? null);
    });
  };

  return (
    <form onSubmit={check} className="flex flex-1 flex-col">
      <h2 className="text-base leading-6 font-medium">Get a verification code</h2>
      <p className="mt-2 mb-6 text-sm leading-5">
        {sent ? (phone ? "A text message with a 6-digit verification code was just sent to " : "An email with a verification code was just sent to ") : "Google will send a verification code to "}
        <span className="font-medium">{way.to}</span>
        {!sent && phone && ". Standard rates apply"}
      </p>
      {sent ? (
        <Field key={sent.id} label="Enter code" value={code} onChange={setCode} autoFocus autoComplete="one-time-code" error={error} />
      ) : (
        error && <p className="text-xs text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>
      )}
      {sent?.code && <p className="mt-2 text-xs text-[#444746] dark:text-[#c4c7c5]">Nothing is sent in development. Your code is {sent.code}</p>}
      <Actions>
        {sent && <TextButton onClick={send}>Resend</TextButton>}
        {onOther && <TextButton onClick={onOther}>Try another way</TextButton>}
        <NextButton pending={pending}>{sent ? "Next" : "Send"}</NextButton>
      </Actions>
    </form>
  );
}
