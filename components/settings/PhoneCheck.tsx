"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { sendPhoneCode, submitPhoneCode } from "@/lib/actions/features";
import { formatPhone } from "@/lib/phone";

const WAYS = { text: "Text me the verification code", call: "Call me with an automated voice message" };
type Way = keyof typeof WAYS;
type Sent = { id: string; code: string | null; phone: string };

const field = "mt-2 block h-10 w-full max-w-[320px] rounded border border-input-border bg-transparent px-3 text-base font-normal outline-none focus:border-blue";
const button = "mt-6 flex h-9 items-center rounded-full bg-cta px-4 text-sm font-medium text-cta-text hover:opacity-90 disabled:bg-chip disabled:text-muted disabled:hover:opacity-100";

export function PhoneVerified() {
  return (
    <>
      <h1 className="text-2xl font-bold">Congratulations!</h1>
      <p className="mt-3 text-sm">Your YouTube account is now verified.</p>
      <Link href="/studio?settings=intermediate" className={`${button} w-max`}>
        Continue
      </Link>
    </>
  );
}

export default function PhoneCheck({ regions, home }: { regions: { code: string; name: string }[]; home: string }) {
  const [way, setWay] = useState<Way>("text");
  const [country, setCountry] = useState(home);
  const [number, setNumber] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const result = await sendPhoneCode(country, number);
      if ("error" in result) return setError(result.error ?? null);
      setError(null);
      setCode("");
      setSent(result);
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const { error } = await submitPhoneCode(sent!.id, code, sent!.phone);
      setError(error ?? null);
      if (!error) setDone(true);
    });
  };

  if (done) return <PhoneVerified />;
  const problem = error && (
    <p role="alert" className="mt-3 text-sm text-[#cc0000] dark:text-[#ff4e45]">
      {error}
    </p>
  );
  if (sent)
    return (
      <form onSubmit={submit}>
        <h1 className="text-2xl font-bold">Phone verification (step 2 of 2)</h1>
        <p className="mt-3 text-sm">
          {way === "text" ? "We sent a text message with your verification code to " : "We're calling you with your verification code at "}
          <span className="font-medium">{formatPhone(sent.phone)}</span>.{" "}
          {way === "text" && "If you didn't get it, go back and choose to get a call instead."}
        </p>
        <label className="mt-6 block text-sm font-medium">
          Enter your 6-digit verification code
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus className={field} />
        </label>
        {problem}
        {sent.code && <p className="mt-3 text-xs text-muted">Nothing is sent in development. Your code is {sent.code}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={pending || code.length < 6} className={button}>
            Submit
          </button>
          <button
            type="button"
            onClick={() => {
              setSent(null);
              setError(null);
            }}
            className="mt-6 flex h-9 items-center rounded-full px-4 text-sm font-medium hover:bg-hover"
          >
            Back
          </button>
        </div>
      </form>
    );
  return (
    <form onSubmit={send}>
      <h1 className="text-2xl font-bold">Phone verification (step 1 of 2)</h1>
      <p className="mt-3 text-sm">To verify your channel, we&apos;ll send a verification code to your phone.</p>
      <fieldset className="mt-6">
        <legend className="text-sm font-medium">How should we deliver the verification code to you?</legend>
        {(Object.keys(WAYS) as Way[]).map((w) => (
          <label key={w} className="mt-3 flex items-center gap-3 text-sm">
            <input type="radio" name="way" checked={way === w} onChange={() => setWay(w)} className="size-5 accent-blue" />
            {WAYS[w]}
          </label>
        ))}
      </fieldset>
      <label className="mt-6 block text-sm font-medium">
        Select your country
        <select value={country} onChange={(e) => setCountry(e.target.value)} className={field}>
          {regions.map((r) => (
            <option key={r.code} value={r.code} className="bg-bg">
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-6 block text-sm font-medium">
        What is your phone number?
        <input type="tel" value={number} onChange={(e) => setNumber(e.target.value)} autoComplete="tel" placeholder={country === "US" ? "(201) 555-5555" : ""} className={field} />
      </label>
      <p className="mt-2 text-xs text-muted">You can use the same phone number for up to 2 channels per year.</p>
      {problem}
      <button type="submit" disabled={pending || number.replace(/\D/g, "").length < 6} className={button}>
        Get code
      </button>
    </form>
  );
}
