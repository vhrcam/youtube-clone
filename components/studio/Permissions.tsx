"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { changeRole, leaveStudioChannel, loadPermissions, removeAccess, sendInvite } from "@/lib/actions/members";
import type { Member } from "@/lib/members";
import { INVITABLE, type Role, ROLES } from "@/lib/roles";
import { Box } from "./DetailsForm";
import StudioDialog, { blueButton, textButton } from "./StudioDialog";

type Loaded = Awaited<ReturnType<typeof loadPermissions>>;

const select = "bg-transparent text-[15px] outline-none";
const options = INVITABLE.map((r) => (
  <option key={r} value={r} className="bg-studio-card">
    {ROLES[r].label}
  </option>
));

function InviteDialog({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("manager");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const result = await sendInvite(email, role);
    setBusy(false);
    if ("error" in result) return setError(result.error);
    onSent();
  };
  return (
    <StudioDialog
      title="Invite a user"
      width={480}
      onClose={onClose}
      actions={
        <>
          <button onClick={onClose} className={textButton}>
            Cancel
          </button>
          <button onClick={send} disabled={busy || !email.trim()} className={blueButton}>
            Done
          </button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && email.trim()) send();
        }}
      >
        <Box label="Email" error={error}>
          <input
            type="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            className="mt-1 w-full bg-transparent text-[15px] outline-none"
          />
        </Box>
        {error && <p className="text-xs text-[#cc0000]">{error}</p>}
        <Box label="Access">
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={`mt-1 w-full ${select}`}>
            {options}
          </select>
        </Box>
        <p className="text-[13px] text-muted">{ROLES[role].text}</p>
      </form>
    </StudioDialog>
  );
}

function Row({ m, onRole, onRemove }: { m: Member; onRole: (r: Role) => void; onRemove: () => void }) {
  const pending = m.daysLeft != null;
  return (
    <li className="flex items-center gap-4 border-b border-studio-border py-3">
      {pending ? (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-chip text-muted">
          <Icon name="account" />
        </span>
      ) : (
        <Avatar src={m.avatar} name={m.name ?? m.email} size={40} />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">
          {m.name ?? m.email}
          {m.you && <span className="text-muted"> (you)</span>}
        </p>
        <p className="truncate text-[13px] text-muted">{pending ? (m.daysLeft ? `Invited, expires in ${m.daysLeft} day${m.daysLeft === 1 ? "" : "s"}` : "Invitation expired") : m.email}</p>
      </div>
      {Boolean(m.daysLeft) && (
        <button
          aria-label="Copy invitation link"
          title="Copy invitation link"
          onClick={() => {
            navigator.clipboard?.writeText(`${location.origin}/channel_invite/${m.id}`);
            toast("Link copied to clipboard");
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover"
        >
          <Icon name="copy" />
        </button>
      )}
      {m.role === "owner" ? (
        <span className="w-[150px] text-[15px] text-muted">{ROLES.owner.label}</span>
      ) : (
        <select value={m.role} aria-label={`Role for ${m.name ?? m.email}`} onChange={(e) => (e.target.value === "remove" ? onRemove() : onRole(e.target.value as Role))} className={`w-[150px] ${select}`}>
          {options}
          <option value="remove" className="bg-studio-card">
            Remove access
          </option>
        </select>
      )}
    </li>
  );
}

export default function Permissions() {
  const [data, setData] = useState<Loaded>(null);
  const [inviting, setInviting] = useState(false);
  const reload = () => loadPermissions().then(setData);
  useEffect(() => {
    loadPermissions().then(setData);
  }, []);
  if (!data) return <p className="text-[15px] text-muted">Loading…</p>;

  const leave = async (action: Promise<void>) => {
    await action;
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the channel's pages kept in memory
    location.assign("/studio");
  };

  if (!data.members) {
    return (
      <section className="max-w-[560px]">
        <h3 className="text-base font-medium">Permissions</h3>
        <p className="mt-2 text-[15px]">
          Your role on {data.channel} is <span className="font-medium">{ROLES[data.role].label}</span>.
        </p>
        <p className="mt-1 text-[13px] text-muted">{ROLES[data.role].text}. Only the owner and managers can see who has access.</p>
        <button onClick={() => leave(leaveStudioChannel())} className="mt-4 -ml-2 h-9 rounded-sm px-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
          Leave channel
        </button>
      </section>
    );
  }

  return (
    <section>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-medium">Permissions</h3>
          <p className="mt-1 max-w-[460px] text-[13px] text-muted">Invite people to help manage your channel. They use their own Google Account, so you never share a password.</p>
        </div>
        <button onClick={() => setInviting(true)} className={blueButton}>
          Invite
        </button>
      </div>
      <ul className="mt-4 border-t border-studio-border">
        {data.members.map((m) => (
          <Row
            key={m.id}
            m={m}
            onRole={async (role) => {
              await changeRole(m.id, role);
              if (m.you) return leave(Promise.resolve());
              toast("Role updated");
              reload();
            }}
            onRemove={async () => {
              if (m.you) return leave(removeAccess(m.id));
              await removeAccess(m.id);
              toast("Access removed");
              reload();
            }}
          />
        ))}
      </ul>
      {inviting && (
        <InviteDialog
          onClose={() => setInviting(false)}
          onSent={() => {
            setInviting(false);
            toast("Invitation created. Copy its link to share it.");
            reload();
          }}
        />
      )}
    </section>
  );
}
