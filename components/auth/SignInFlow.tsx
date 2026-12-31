"use client";

import { useState, useTransition } from "react";
import { lookupEmail, signIn } from "@/app/signin/actions";
import Avatar from "@/components/Avatar";
import { Actions, AuthCard, Field, NextButton, TextButton } from "./AuthCard";

export default function SignInFlow({ next, add = false, known = "" }: { next: string; add?: boolean; known?: string }) {
  const [step, setStep] = useState<"email" | "password">(known ? "password" : "email");
  const [email, setEmail] = useState(known);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const to = (path: string, extra = {}) => `${path}?${new URLSearchParams({ ...extra, ...(next !== "/" ? { next } : {}), ...(add ? { add: "1" } : {}) })}`;

  const submitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return setError("Enter an email or phone number");
    start(async () => {
      const result = await lookupEmail(email);
      if (!result.ok) return setError(result.error);
      setError(null);
      setStep("password");
    });
  };

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError("Enter a password");
    start(async () => {
      const result = await signIn(email, password, next, add);
      if (result.next) location.assign(result.next);
      else setError(result.error ?? null);
    });
  };

  if (step === "email") {
    return (
      <AuthCard title="Sign in" subtitle="to continue to YouTube">
        <form noValidate onSubmit={submitEmail} className="flex flex-1 flex-col">
          <Field label="Email or phone" value={email} onChange={setEmail} type="email" autoComplete="username" autoFocus error={error} />
          <div className="mt-1">
            <TextButton href={to("/signin/usernamerecovery")}>Forgot email?</TextButton>
          </div>
          <p className="mt-8 text-sm leading-5 text-[#444746] dark:text-[#c4c7c5]">
            Not your computer? Use Guest mode to sign in privately.{" "}
            <a href="https://support.google.com/accounts?p=signin_privatebrowsing&amp;hl=en-US" target="_blank" rel="noreferrer" className="font-medium text-[#0b57d0] dark:text-[#a8c7fa]">
              Learn more about using Guest mode
            </a>
          </p>
          <Actions>
            <TextButton href={to("/signup")}>Create account</TextButton>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Welcome"
      subtitle={
        <button
          type="button"
          onClick={() => {
            setStep("email");
            setPassword("");
            setError(null);
          }}
          className="inline-flex h-8 items-center gap-2 rounded-full border border-[#747775] py-0.5 pr-3 pl-0.5 text-sm font-medium hover:bg-black/5 dark:border-[#8e918f] dark:hover:bg-white/5"
        >
          <Avatar src={null} name={email} size={24} />
          {email}
          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
            <path d="M7 10l5 5 5-5z" />
          </svg>
        </button>
      }
    >
      <form onSubmit={submitPassword} className="flex flex-1 flex-col">
        <p className="mb-6 text-sm">To continue, first verify it&apos;s you</p>
        <Field label="Enter your password" value={password} onChange={setPassword} type={show ? "text" : "password"} autoComplete="current-password" autoFocus error={error} />
        <label className="mt-4 flex w-fit cursor-pointer items-center gap-4 text-sm">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-[18px] accent-[#0b57d0]" />
          Show password
        </label>
        <Actions>
          <TextButton href={to("/signin/recovery", { email })}>Forgot password?</TextButton>
          <NextButton pending={pending} />
        </Actions>
      </form>
    </AuthCard>
  );
}
