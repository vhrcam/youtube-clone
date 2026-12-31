"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { formatDate } from "@/lib/format";
import CancelDialog from "./CancelDialog";

export type MembershipView = {
  name: string;
  label: string;
  art: React.ReactNode;
  price: string;
  until: number;
  renews: boolean;
  trial: boolean;
  fixed: boolean;
  href?: string;
  family?: boolean;
  next?: string;
};

export default function MembershipCard({ m, setRenewal }: { m: MembershipView; setRenewal: (renews: boolean, reason?: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [cancel, setCancel] = useState(false);
  const ends = formatDate(m.until);
  const status = m.fixed
    ? `Membership ends ${ends}`
    : !m.renews
      ? `Benefits end ${ends}`
      : m.trial
        ? `Free trial ends ${ends}`
        : `Next billing date: ${ends}`;
  const resume = async () => {
    await setRenewal(true);
    toast("Your membership will continue");
  };
  return (
    <div className="rounded-xl border border-divider">
      <div className="flex items-center gap-x-4 gap-y-2 px-6 py-5 max-sm:flex-wrap">
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full">{m.art}</div>
        <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-64px)]">
          {m.href ? (
            <Link translate="no" href={m.href} className="text-base font-medium hover:underline">
              {m.name}
            </Link>
          ) : (
            <p translate="no" className="text-base font-medium">{m.name}</p>
          )}
          <p className="text-sm text-muted">{m.label}</p>
          <p className="mt-1 text-sm">
            {status} • {m.price}
          </p>
          {m.next && <p className="text-sm text-muted">{`Changes to ${m.next} on ${ends}`}</p>}
        </div>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="h-9 shrink-0 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover max-sm:ml-12">
          Manage membership
        </button>
      </div>
      {open && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider px-6 py-4">
          <p className="flex-1 text-sm text-muted">Billed with Test card, always approves</p>
          {m.family && (
            <Link href="/myaccount/family" className="flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
              Manage family group
            </Link>
          )}
          {m.fixed ? null : m.renews ? (
            <button onClick={() => setCancel(true)} className="h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
              Deactivate
            </button>
          ) : (
            <button onClick={resume} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
              Resume membership
            </button>
          )}
        </div>
      )}
      {cancel && (
        <CancelDialog
          name={m.name}
          ends={ends}
          onClose={() => setCancel(false)}
          onCancel={async (reason) => {
            await setRenewal(false, reason);
            toast("Your membership was canceled");
          }}
        />
      )}
    </div>
  );
}
