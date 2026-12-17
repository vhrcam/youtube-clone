"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { applyToPartnerProgram, setEarnNotify } from "@/lib/actions/studio";

const blue = "h-9 shrink-0 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50";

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
    <button onClick={toggle} disabled={pending} className="flex h-9 shrink-0 items-center gap-2 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
      <Icon name="bellRing" size={20} />
      Notifications on
    </button>
  ) : (
    <button onClick={toggle} disabled={pending} className={blue}>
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
      <button onClick={() => setOpen(true)} className={blue}>
        Apply now
      </button>
      {open && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div role="dialog" aria-label="Review base terms" className="flex w-[min(600px,100%)] flex-col rounded-lg bg-studio-card shadow-xl">
            <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
              <h2 className="text-xl font-medium">Review base terms</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" />
              </button>
            </div>
            <div className="px-6 py-4">
              <p className="text-[15px]">YouTube Partner Program base terms</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-[13px] text-muted">
                {TERMS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <label className="mt-5 flex cursor-pointer items-start gap-3 text-[15px]">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 accent-[#065fd4]" />
                I agree to the YouTube Partner Program base terms
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-studio-border px-6 py-3">
              <button onClick={() => setOpen(false)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                Cancel
              </button>
              <button onClick={accept} disabled={!agreed || pending} className={blue}>
                Accept
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
