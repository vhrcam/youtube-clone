"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Field, NextButton, TextButton } from "@/components/auth/AuthCard";
import { changePassword, type ContactField, removeContact, saveBirthday, saveContact, saveGender, saveName, sendContactCode } from "@/lib/actions/google";
import { formatPhone } from "@/lib/phone";
import { soft } from "./cards";
import { CodeSteps, type Sent, ShowPassword } from "./parts";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const GENDERS = ["Female", "Male", "Rather not say"];
const card = "flex flex-col rounded-[20px] bg-white p-6 dark:bg-[#1e1f20]";
const red = "text-xs text-[#b3261e] dark:text-[#f2b8b5]";

type Result = { error: string } | void;

function useSave() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (run: () => Promise<Result>) => (e?: React.FormEvent) => {
    e?.preventDefault();
    start(async () => setError((await run())?.error ?? null));
  };
  return { error, pending, save };
}

function Form({ onSubmit, back, label = "Save", pending, children }: { onSubmit: (e: React.FormEvent) => void; back: string; label?: string; pending: boolean; children: ReactNode }) {
  return (
    <form onSubmit={onSubmit} className={card}>
      {children}
      <div className="mt-8 flex justify-end gap-2">
        <TextButton href={`/myaccount/${back}`}>Cancel</TextButton>
        <NextButton pending={pending}>{label}</NextButton>
      </div>
    </form>
  );
}

export function NameForm({ first: savedFirst, last: savedLast }: { first: string; last: string }) {
  const [first, setFirst] = useState(savedFirst);
  const [last, setLast] = useState(savedLast);
  const { error, pending, save } = useSave();
  return (
    <Form onSubmit={save(() => saveName(first, last))} back="personal-info" pending={pending}>
      <Field label="First name" value={first} onChange={setFirst} autoComplete="given-name" error={error} />
      <div className="mt-6">
        <Field label="Last name" value={last} onChange={setLast} autoComplete="family-name" />
      </div>
      <h2 className="mt-8 text-base leading-6 font-medium">Who can see your name</h2>
      <p className={`mt-1 text-sm leading-5 ${soft}`}>Anyone can see this info when they communicate with you or view content you create in Google services.</p>
    </Form>
  );
}

export function BirthdayForm({ value }: { value: string | null }) {
  const [y, m, d] = (value ?? "").split("-");
  const [month, setMonth] = useState(Number(m) || 0);
  const [day, setDay] = useState(d ? String(Number(d)) : "");
  const [year, setYear] = useState(y ?? "");
  const { error, pending, save } = useSave();
  return (
    <Form onSubmit={save(() => saveBirthday(Number(year), month, Number(day)))} back="personal-info" pending={pending}>
      <div className="flex gap-3">
        <label className="relative block flex-1">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="h-14 w-full appearance-none rounded border border-[#747775] bg-transparent px-4 text-base outline-none focus:border-2 focus:border-[#0b57d0] dark:border-[#8e918f] dark:bg-[#1e1f20] dark:focus:border-[#a8c7fa]"
          >
            {!month && <option value={0} />}
            {MONTHS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
          <span className={`pointer-events-none absolute top-0 left-3 -translate-y-1/2 bg-white px-1 text-xs dark:bg-[#1e1f20] ${soft}`}>Month</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 right-3 size-6 -translate-y-1/2" fill="currentColor" aria-hidden>
            <path d="M7 10l5 5 5-5z" />
          </svg>
        </label>
        <div className="w-16 min-[600px]:w-24">
          <Field label="Day" value={day} onChange={(v) => setDay(v.replace(/\D/g, "").slice(0, 2))} />
        </div>
        <div className="w-20 min-[600px]:w-28">
          <Field label="Year" value={year} onChange={(v) => setYear(v.replace(/\D/g, "").slice(0, 4))} />
        </div>
      </div>
      {error && <p className={`mt-2 ${red}`}>{error}</p>}
    </Form>
  );
}

export function GenderForm({ value }: { value: string | null }) {
  const own = value !== null && !GENDERS.includes(value) && value !== "Custom" ? value : "";
  const [choice, setChoice] = useState(own ? "Custom" : value);
  const [custom, setCustom] = useState(own);
  const { error, pending, save } = useSave();
  return (
    <Form onSubmit={save(() => saveGender((choice === "Custom" && custom) || choice || ""))} back="personal-info" pending={pending}>
      {[...GENDERS, "Custom"].map((g) => (
        <label key={g} className="flex h-12 cursor-pointer items-center gap-4 text-base">
          <input type="radio" name="gender" checked={choice === g} onChange={() => setChoice(g)} className="size-5 accent-[#0b57d0] dark:accent-[#a8c7fa]" />
          {g}
        </label>
      ))}
      {choice === "Custom" && (
        <div className="mt-2 pl-9">
          <Field label="What's your gender?" value={custom} onChange={(v) => setCustom(v.slice(0, 40))} />
        </div>
      )}
      {error && <p className={`mt-2 ${red}`}>{error}</p>}
    </Form>
  );
}

export function PasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const { error, pending, save } = useSave();
  return (
    <Form onSubmit={save(async () => (password === confirm ? changePassword(password) : { error: "Those passwords didn't match. Try again." }))} back="security" label="Change password" pending={pending}>
      <Field label="New password" value={password} onChange={setPassword} type={show ? "text" : "password"} autoComplete="new-password" autoFocus />
      <p className={`mt-2 mb-6 text-xs ${soft}`}>
        <span className="font-medium">Password strength:</span> Use at least 8 characters. Don&apos;t use a password from another site, or something too obvious like your pet&apos;s name.
      </p>
      <Field label="Confirm new password" value={confirm} onChange={setConfirm} type={show ? "text" : "password"} autoComplete="new-password" error={error} />
      <ShowPassword show={show} onChange={setShow} />
    </Form>
  );
}

export function ContactForm({ field, value }: { field: ContactField; value: string | null }) {
  const phone = field === "phone";
  const what = phone ? "recovery phone" : "recovery email";
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const { error, pending, save } = useSave();

  if (sent?.about) {
    const clean = sent.about;
    return (
      <div className={card}>
        <CodeSteps
          first={sent}
          way={{ kind: phone ? "phone" : "email", to: phone ? formatPhone(clean) : clean }}
          onSend={() => sendContactCode(field, clean)}
          onDone={async (id, ticket) => {
            await saveContact(field, clean, id, ticket);
          }}
        />
      </div>
    );
  }

  if (editing) {
    const send = save(async () => {
      const result = await sendContactCode(field, text);
      if (result.error !== undefined) return { error: result.error };
      setSent(result);
    });
    return (
      <form noValidate onSubmit={send} className={card}>
        <Field label={phone ? "Phone number" : "Recovery email"} value={text} onChange={setText} type={phone ? "tel" : "email"} autoComplete={phone ? "tel" : "email"} autoFocus error={error} />
        <div className="mt-8 flex justify-end gap-2">
          <TextButton onClick={() => setEditing(false)}>Cancel</TextButton>
          <NextButton pending={pending} />
        </div>
      </form>
    );
  }

  return (
    <div className={`${card} gap-4`}>
      <p className="text-base leading-6 [overflow-wrap:anywhere]">{value ? (phone ? formatPhone(value) : value) : `You haven't added a ${what}`}</p>
      <div className="flex justify-end gap-2">
        {value && <TextButton onClick={save(() => removeContact(field))}>Delete</TextButton>}
        <TextButton onClick={() => setEditing(true)}>{value ? "Edit" : `Add ${what}`}</TextButton>
      </div>
    </div>
  );
}
