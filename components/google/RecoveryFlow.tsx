"use client";

import { useState, useTransition } from "react";
import { Actions, AuthCard, Field, NextButton, TextButton } from "@/components/auth/AuthCard";
import { recoveryWays, resetPassword, sendRecoveryCode } from "@/lib/actions/recovery";
import { AccountChip, CodeSteps, GoogleG, ShowPassword, type Way } from "./parts";

type Account = { login: string; ways: Way[] };

export default function RecoveryFlow({ account: known, next, add }: { account: Account | null; next: string; add: boolean }) {
  const [account, setAccount] = useState(known);
  const [login, setLogin] = useState("");
  const [way, setWay] = useState(0);
  const [proof, setProof] = useState<{ id: string; ticket: string } | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const query = new URLSearchParams({ ...(next !== "/" && { next }), ...(add && { add: "1" }) }).toString();
  const to = (path: string) => (query ? `${path}?${query}` : path);

  const find = (e: React.FormEvent) => {
    e.preventDefault();
    if (!login.trim()) return setError("Enter an email or phone number");
    start(async () => {
      const result = await recoveryWays(login);
      if (result.ways) {
        setError(null);
        setAccount({ login, ways: result.ways });
      } else setError(result.error ?? null);
    });
  };

  if (!account)
    return (
      <AuthCard logo={<GoogleG />} title="Account recovery" subtitle="Recover your Google Account">
        <form onSubmit={find} className="flex flex-1 flex-col">
          <Field label="Email or phone" value={login} onChange={setLogin} autoComplete="username" autoFocus error={error} />
          <div className="mt-1">
            <TextButton href={to("/signin/usernamerecovery")}>Forgot email?</TextButton>
          </div>
          <Actions>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );

  const chip = <AccountChip login={account.login} href={to("/signin")} />;

  if (proof) {
    const save = (e: React.FormEvent) => {
      e.preventDefault();
      if (password.length < 8) return setError("Use 8 characters or more for your password");
      if (password !== confirm) return setError("Those passwords didn't match. Try again.");
      start(async () => {
        const result = await resetPassword(proof.id, proof.ticket, password, next, add);
        if (result.next) location.assign(result.next);
        else setError(result.error ?? null);
      });
    };
    return (
      <AuthCard logo={<GoogleG />} title="Change password" subtitle={chip}>
        <form onSubmit={save} className="flex flex-1 flex-col">
          <p className="mb-6 text-sm leading-5">Create a new, strong password that you don&apos;t use for other websites</p>
          <Field label="Create password" value={password} onChange={setPassword} type={show ? "text" : "password"} autoComplete="new-password" autoFocus />
          <p className="mt-2 mb-4 text-xs text-[#444746] dark:text-[#c4c7c5]">At least 8 characters</p>
          <Field label="Confirm" value={confirm} onChange={setConfirm} type={show ? "text" : "password"} autoComplete="new-password" error={error} />
          <ShowPassword show={show} onChange={setShow} />
          <Actions>
            <NextButton pending={pending}>Save password</NextButton>
          </Actions>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      logo={<GoogleG />}
      title="Account recovery"
      subtitle={
        <>
          <p className="mb-4">To help keep your account safe, Google wants to make sure it&apos;s really you trying to sign in</p>
          {chip}
        </>
      }
    >
      <CodeSteps
        key={way}
        way={account.ways[way]}
        onSend={() => sendRecoveryCode(account.login)}
        onDone={(id, ticket) => setProof({ id, ticket })}
        onOther={account.ways.length > 1 ? () => setWay((w) => (w + 1) % account.ways.length) : undefined}
      />
    </AuthCard>
  );
}
