"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Actions, AuthCard, Field, NextButton } from "@/components/auth/AuthCard";
import Avatar from "@/components/Avatar";
import { accountNamed, foundAccounts, sendFinderCode } from "@/lib/actions/recovery";
import { normalizePhone } from "@/lib/phone";
import { CodeSteps, GoogleG } from "./parts";

export default function FindEmailFlow({ next, add }: { next: string; add: boolean }) {
  const [step, setStep] = useState<"contact" | "name" | "none" | "code">("contact");
  const [contact, setContact] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [found, setFound] = useState<{ email: string; name: string; avatar: string | null }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const phone = normalizePhone(contact);

  if (found)
    return (
      <AuthCard logo={<GoogleG />} title="Choose an account">
        <ul>
          {found.map((a) => (
            <li key={a.email} className="border-b border-[#c4c7c5] dark:border-[#444746]">
              <Link
                href={`/signin?${new URLSearchParams({ email: a.email, ...(next !== "/" && { next }), ...(add && { add: "1" }) })}`}
                className="flex items-center gap-3 px-3 py-3.5 hover:bg-[#444746]/[.08] dark:hover:bg-[#c4c7c5]/[.08]"
              >
                <Avatar src={a.avatar} name={a.name} size={28} />
                <span className="min-w-0">
                  <span className="block truncate text-sm leading-5 font-medium">{a.name}</span>
                  <span className="block truncate text-xs leading-4 text-[#444746] dark:text-[#c4c7c5]">{a.email}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </AuthCard>
    );

  if (step === "contact") {
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!phone && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.trim())) return setError("Enter a valid email or phone number");
      setError(null);
      setStep("name");
    };
    return (
      <AuthCard logo={<GoogleG />} title="Find your email" subtitle="Enter your phone number or recovery email">
        <form onSubmit={submit} className="flex flex-1 flex-col">
          <Field label="Phone number or email" value={contact} onChange={setContact} autoFocus error={error} />
          <Actions>
            <NextButton />
          </Actions>
        </form>
      </AuthCard>
    );
  }

  if (step === "name") {
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!first.trim()) return setError("Enter first name");
      start(async () => {
        const known = await accountNamed(contact, first, last);
        setError(null);
        setStep(known ? "code" : "none");
      });
    };
    return (
      <AuthCard logo={<GoogleG />} title="What’s your name?" subtitle="Enter the name on your Google Account">
        <form onSubmit={submit} className="flex flex-1 flex-col gap-6">
          <Field label="First name" value={first} onChange={setFirst} autoComplete="given-name" autoFocus error={error} />
          <Field label="Last name (optional)" value={last} onChange={setLast} autoComplete="family-name" />
          <Actions>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );
  }

  if (step === "none")
    return (
      <AuthCard logo={<GoogleG />} title="No account found" subtitle="There’s no Google Account with the info you provided">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep("contact");
          }}
          className="flex flex-1 flex-col"
        >
          <Actions>
            <NextButton>Try again</NextButton>
          </Actions>
        </form>
      </AuthCard>
    );

  return (
    <AuthCard logo={<GoogleG />} title="Find your email">
      <CodeSteps
        way={{ kind: phone ? "phone" : "email", to: contact.trim() }}
        onSend={() => sendFinderCode(contact, first, last)}
        onDone={async (id, ticket) => setFound(await foundAccounts(id, ticket, contact, first, last))}
      />
    </AuthCard>
  );
}
