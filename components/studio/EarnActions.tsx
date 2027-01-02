"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { acceptModule, applyToPartnerProgram, linkPayee, setEarnNotify } from "@/lib/actions/partner";
import { type Agreement, AGREEMENTS, type Payee } from "@/lib/partnerTypes";
import { regionsByName } from "@/lib/regions";
import { Box, Check, Radio } from "./DetailsForm";
import Select from "./Select";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";
import { useGate } from "./useGate";

export function NotifyButton({ on }: { on: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const toggle = () =>
    start(async () => {
      await setEarnNotify(!on);
      toast(on ? "Notifications turned off" : "We'll notify you when you're eligible");
      router.refresh();
    });
  return on ? (
    <button onClick={toggle} disabled={pending} className={secondary}>
      <Icon name="bellRing" size={20} />
      Notifications on
    </button>
  ) : (
    <button onClick={toggle} disabled={pending} className={primary}>
      Get notified
    </button>
  );
}

export const Terms = ({ kind }: { kind: Agreement }) => (
  <ul className="mb-5 list-disc space-y-2 pl-5 text-sm text-muted">
    {AGREEMENTS[kind].terms.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

export function TermsButton({ kind, label = "Get started", then }: { kind: Agreement; label?: string; then?: string }) {
  const router = useRouter();
  const canApply = useGate("partner");
  const [open, setOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [pending, start] = useTransition();
  const { name } = AGREEMENTS[kind];
  const accept = () =>
    start(async () => {
      const res = await (kind === "base" ? applyToPartnerProgram() : acceptModule(kind));
      if (res.error) return toast(res.error);
      setOpen(false);
      if (then) router.push(then);
    });
  return (
    <>
      <button onClick={() => (kind !== "base" || canApply()) && setOpen(true)} className={primary}>
        {label}
      </button>
      {open && (
        <StudioDialog
          title={kind === "base" ? "Review base terms" : "Review module"}
          width={600}
          onClose={() => setOpen(false)}
          actions={
            <>
              <button type="button" onClick={() => setOpen(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" onClick={accept} disabled={!agreed || pending} className={primary}>
                Accept
              </button>
            </>
          }
        >
          <p className="mb-3 text-base font-medium">{name}</p>
          <Terms kind={kind} />
          <Check checked={agreed} onChange={setAgreed} label={`I accept the ${name}`} />
        </StudioDialog>
      )}
    </>
  );
}

export function ApplyAgainButton() {
  const [pending, start] = useTransition();
  return (
    <button
      onClick={() =>
        start(async () => {
          const res = await applyToPartnerProgram();
          if (res.error) toast(res.error);
        })
      }
      disabled={pending}
      className={primary}
    >
      Apply again
    </button>
  );
}

export function PayeeButton({ value, email, country, locked }: { value?: Payee | null; email: string; country: string; locked?: string }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: value?.type ?? "individual", name: value?.name ?? "", country: value?.country ?? country });
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await linkPayee(form);
      if (res.error) return toast(res.error);
      setOpen(false);
      toast(value ? "Linked account changed" : "Your AdSense for YouTube account is linked");
    });
  return (
    <>
      <button onClick={() => setOpen(true)} disabled={Boolean(locked)} title={locked} className={value ? secondary : primary}>
        {value ? "Change association" : "Start"}
      </button>
      {open && (
        <StudioDialog
          title="AdSense for YouTube"
          width={520}
          onClose={() => setOpen(false)}
          actions={
            <>
              <button type="button" onClick={() => setOpen(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" onClick={save} disabled={!form.name.trim() || pending} className={primary}>
                Accept association
              </button>
            </>
          }
        >
          <p className="text-sm text-muted">You get paid through the AdSense for YouTube account linked to your channel. You can use one account for more than one channel.</p>
          <p className="mt-4 text-xs text-muted">Google Account</p>
          <p className="text-base" translate="no">
            {email}
          </p>
          <div className="mt-4 mb-5 flex flex-wrap gap-x-6">
            <Radio checked={form.type === "individual"} onChange={() => setForm({ ...form, type: "individual" })} label="Individual" />
            <Radio checked={form.type === "business"} onChange={() => setForm({ ...form, type: "business" })} label="Business" />
          </div>
          <div className="space-y-4">
            <Box label="Payee name">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.slice(0, 100) })} aria-label="Payee name" placeholder="The name on your bank account" className="mt-1 w-full bg-transparent text-base outline-none" />
            </Box>
            <Select label="Country or region" value={form.country} options={regionsByName().map((r) => [r.code, r.name] as const)} onChange={(c) => setForm({ ...form, country: c })} />
          </div>
        </StudioDialog>
      )}
    </>
  );
}
