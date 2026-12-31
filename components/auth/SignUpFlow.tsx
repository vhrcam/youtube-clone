"use client";

import { useState, useTransition } from "react";
import { emailTaken, signUp } from "@/app/signin/actions";
import { toBirthday } from "@/lib/birthday";
import { Actions, AuthCard, Field, NextButton } from "./AuthCard";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function Select({ label, value, onChange, options, error }: { label: string; value: string; onChange: (v: string) => void; options: string[]; error?: boolean }) {
  return (
    <label className="relative block flex-1">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`peer h-14 w-full appearance-none rounded border bg-transparent px-4 text-base outline-none focus:border-2 dark:bg-[#1e1f20] ${
          error ? "border-[#b3261e]" : "border-[#747775] focus:border-[#0b57d0] dark:border-[#8e918f] dark:focus:border-[#a8c7fa]"
        } ${value ? "" : "text-transparent"}`}
      >
        <option value="" />
        {options.map((o) => (
          <option key={o} value={o} className="text-[#1f1f1f] dark:text-[#e3e3e3]">
            {o}
          </option>
        ))}
      </select>
      <span className={`pointer-events-none absolute left-3 bg-white px-1 transition-all dark:bg-[#1e1f20] ${value ? "top-0 -translate-y-1/2 text-xs" : "top-1/2 -translate-y-1/2 text-base"} text-[#444746] dark:text-[#c4c7c5]`}>
        {label}
      </span>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 right-3 size-6 -translate-y-1/2" fill="currentColor" aria-hidden>
        <path d="M7 10l5 5 5-5z" />
      </svg>
    </label>
  );
}

export default function SignUpFlow({ next, add = false }: { next: string; add?: boolean }) {
  const [step, setStep] = useState(0);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [year, setYear] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const birthday = toBirthday(Number(year), MONTHS.indexOf(month) + 1, Number(day));

  const go = (fn: () => string | null | Promise<string | null>) => (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const problem = await fn();
      setError(problem);
      if (!problem) setStep((s) => s + 1);
    });
  };

  if (step === 0) {
    return (
      <AuthCard title="Create a Google Account" subtitle="Enter your name">
        <form onSubmit={go(() => (first.trim() ? null : "Enter first name"))} className="flex flex-1 flex-col gap-6">
          <Field label="First name" value={first} onChange={setFirst} autoFocus autoComplete="given-name" error={error} />
          <Field label="Last name (optional)" value={last} onChange={setLast} autoComplete="family-name" />
          <Actions>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );
  }

  if (step === 1) {
    const check = () => {
      if (!month || !day || !year) return "Please fill in a complete birthday";
      if (!birthday) return "Enter a valid birthday";
      if (!gender) return "Please select your gender";
      return null;
    };
    return (
      <AuthCard title="Basic information" subtitle="Enter your birthday and gender">
        <form onSubmit={go(check)} className="flex flex-1 flex-col gap-6">
          <div className="flex gap-3">
            <Select label="Month" value={month} onChange={setMonth} options={MONTHS} />
            <div className="w-16 min-[600px]:w-24">
              <Field label="Day" value={day} onChange={(v) => setDay(v.replace(/\D/g, "").slice(0, 2))} />
            </div>
            <div className="w-20 min-[600px]:w-28">
              <Field label="Year" value={year} onChange={(v) => setYear(v.replace(/\D/g, "").slice(0, 4))} />
            </div>
          </div>
          <Select label="Gender" value={gender} onChange={setGender} options={["Female", "Male", "Rather not say", "Custom"]} />
          {error && <p className="text-xs text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
          <Actions>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );
  }

  if (step === 2) {
    const check = async () => {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return "Enter a valid email address";
      return (await emailTaken(email)) ? "That email is already in use. Try another." : null;
    };
    return (
      <AuthCard title="Use your existing email" subtitle="Enter the email address you want to use for your Google Account">
        <form noValidate onSubmit={go(check)} className="flex flex-1 flex-col">
          <Field label="Email" value={email} onChange={setEmail} type="email" autoFocus autoComplete="email" error={error} />
          <p className="mt-2 text-xs text-[#444746] dark:text-[#c4c7c5]">You&apos;ll need to confirm that this email belongs to you.</p>
          <Actions>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );
  }

  const finish = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Use 8 characters or more for your password");
    if (password !== confirm) return setError("Those passwords didn't match. Try again.");
    start(async () => {
      const result = await signUp({ firstName: first, lastName: last, birthday: birthday ?? "", gender, email, password }, next, add);
      if (result.next) location.assign(result.next);
      else setError(result.error ?? null);
    });
  };

  return (
    <AuthCard title="Create a strong password" subtitle="Create a strong password with a mix of letters, numbers and symbols">
      <form onSubmit={finish} className="flex flex-1 flex-col gap-6">
        <Field label="Password" value={password} onChange={setPassword} type={show ? "text" : "password"} autoFocus autoComplete="new-password" />
        <Field label="Confirm" value={confirm} onChange={setConfirm} type={show ? "text" : "password"} autoComplete="new-password" error={error} />
        <label className="flex w-fit cursor-pointer items-center gap-4 text-sm">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-[18px] accent-[#0b57d0]" />
          Show password
        </label>
        <Actions>
          <NextButton pending={pending} />
        </Actions>
      </form>
    </AuthCard>
  );
}
