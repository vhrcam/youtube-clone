"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { applyToPartnerProgram, setEarnNotify } from "@/lib/actions/studio";
import { Check } from "./DetailsForm";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";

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

const TERMS = [
  "Your channel has to follow YouTube's Community Guidelines, Terms of Service and monetization policies.",
  "You keep the rights to your videos and need the rights to everything in them that you earn from.",
  "Reviewers look at your channel's main theme, most viewed videos, newest videos and metadata.",
  "If your channel isn't accepted, you can apply again 30 days later.",
];

export function ApplyButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [pending, start] = useTransition();
  const accept = () =>
    start(async () => {
      const res = await applyToPartnerProgram();
      if (res.error) return toast(res.error);
      setOpen(false);
      router.refresh();
    });
  return (
    <>
      <button onClick={() => setOpen(true)} className={primary}>
        Apply now
      </button>
      {open && (
        <StudioDialog
          title="Review base terms"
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
          <p className="text-base font-medium">YouTube Partner Program base terms</p>
          <ul className="mt-3 mb-5 list-disc space-y-2 pl-5 text-sm text-muted">
            {TERMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <Check checked={agreed} onChange={setAgreed} label="I agree to the YouTube Partner Program base terms" />
        </StudioDialog>
      )}
    </>
  );
}
