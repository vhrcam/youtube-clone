"use client";

import { useState, useTransition } from "react";
import { Actions, AuthCard, Field, NextButton, TextButton } from "@/components/auth/AuthCard";
import { confirmPassword } from "@/lib/actions/google";
import { AccountChip, GoogleG, ShowPassword } from "./parts";

export default function VerifyFlow({ email, firstName, next }: { email: string; firstName: string; next: string }) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError("Enter a password");
    start(async () => {
      const result = await confirmPassword(password, next);
      if (result?.error) setError(result.error);
    });
  };

  return (
    <AuthCard logo={<GoogleG />} title={`Hi ${firstName}`} subtitle={<AccountChip login={email} />}>
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <p className="mb-6 text-sm">To continue, first verify it&apos;s you</p>
        <Field label="Enter your password" value={password} onChange={setPassword} type={show ? "text" : "password"} autoComplete="current-password" autoFocus error={error} />
        <ShowPassword show={show} onChange={setShow} />
        <Actions>
          <TextButton href={`/signin/recovery?${new URLSearchParams({ email, next, add: "1" })}`}>Forgot password?</TextButton>
          <NextButton pending={pending} />
        </Actions>
      </form>
    </AuthCard>
  );
}
