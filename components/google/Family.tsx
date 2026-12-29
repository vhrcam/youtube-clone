"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Field, NextButton, TextButton } from "@/components/auth/AuthCard";
import Avatar from "@/components/Avatar";
import GDialog from "@/components/history/GDialog";
import { toast } from "@/components/Toast";
import { answerFamilyInvite, leaveFamily, removeFromFamily, sendFamilyInvite } from "@/lib/actions/family";
import type { FamilyInvite, FamilyPerson } from "@/lib/family";
import { iconButton, soft } from "./cards";
import { Symbol } from "./icons";

function Ask({ title, action, done, run, onClose, children }: { title: string; action: string; done: string; run: () => ReturnType<typeof leaveFamily>; onClose: () => void; children: ReactNode }) {
  const [pending, start] = useTransition();
  const confirm = () =>
    start(async () => {
      const result = await run();
      toast("error" in result ? result.error : done);
      onClose();
    });
  return (
    <GDialog label={title} onClose={onClose}>
      <h2 className="text-2xl">{title}</h2>
      <p className={`mt-4 text-sm leading-5 ${soft}`}>{children}</p>
      <form action={confirm} className="mt-6 flex justify-end gap-2">
        <TextButton onClick={onClose}>Cancel</TextButton>
        <NextButton pending={pending}>{action}</NextButton>
      </form>
    </GDialog>
  );
}

export function RemovePerson({ person }: { person: FamilyPerson }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const member = person.state === "member";
  const cancel = () =>
    start(async () => {
      const result = await removeFromFamily(person.id);
      toast("error" in result ? result.error : "Invitation canceled");
    });
  return (
    <>
      <button
        aria-label={member ? `Remove ${person.name}` : `Cancel invitation to ${person.email}`}
        title={member ? "Remove member" : "Cancel invitation"}
        disabled={pending}
        onClick={member ? () => setAsking(true) : cancel}
        className={iconButton}
      >
        <Symbol name="close" />
      </button>
      {asking && (
        <Ask title={`Remove ${person.name}?`} action="Remove" done={`Removed ${person.name}`} run={() => removeFromFamily(person.id)} onClose={() => setAsking(false)}>
          They&apos;ll lose access to your YouTube Premium family plan, but keep their Google Account.
        </Ask>
      )}
    </>
  );
}

export function LeaveGroup({ manager }: { manager: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <TextButton onClick={() => setAsking(true)}>Leave family group</TextButton>
      {asking && (
        <Ask title="Leave family group?" action="Leave" done="You left the family group" run={leaveFamily} onClose={() => setAsking(false)}>
          You&apos;ll lose access to {manager}&apos;s YouTube Premium family plan, but keep your Google Account.
        </Ask>
      )}
    </>
  );
}

export function InviteForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const result = await sendFamilyInvite(email);
      if ("error" in result) return setError(result.error);
      toast(`Invitation sent to ${email.trim()}`);
      setEmail("");
    });
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="p-6"
    >
      <Field
        label="Email"
        type="email"
        value={email}
        onChange={(v) => {
          setEmail(v);
          setError(null);
        }}
        error={error}
        autoComplete="off"
      />
      <div className="mt-4 flex justify-end">
        <NextButton pending={pending}>Send</NextButton>
      </div>
    </form>
  );
}

export function InviteCard({ invite }: { invite: FamilyInvite }) {
  const [pending, start] = useTransition();
  const answer = (join: boolean) =>
    start(async () => {
      const result = await answerFamilyInvite(invite.ownerId, join);
      toast("error" in result ? result.error : join ? `You joined ${invite.name}'s family group` : "Invitation declined");
    });
  return (
    <div className="p-6">
      <div className="flex items-center gap-5">
        <Avatar src={invite.avatar} name={invite.name} size={40} />
        <div className="min-w-0">
          <p className="text-base leading-6 font-medium [overflow-wrap:anywhere]">{invite.name} invited you to join their family group</p>
          <p className={`text-sm leading-5 [overflow-wrap:anywhere] ${soft}`}>{invite.email}</p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-5">You&apos;ll get YouTube Premium while their family plan lasts. Your name, photo, and email address will be shared with the group.</p>
      <form action={() => answer(true)} className="mt-4 flex justify-end gap-2">
        <TextButton onClick={() => answer(false)}>No thanks</TextButton>
        <NextButton pending={pending}>Join family group</NextButton>
      </form>
    </div>
  );
}
