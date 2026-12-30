"use client";

import { useState } from "react";
import { useEscape } from "@/components/useEscape";

const REASONS = ["It costs too much", "I don't use it enough", "I'm having technical issues", "I'm switching to a different membership", "Other"];

export default function CancelDialog({ name, ends, onCancel, onClose }: { name: string; ends: string; onCancel: () => Promise<void>; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEscape(onClose);
  const text = "text-sm leading-5 text-muted";
  const flat = "h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover disabled:opacity-40";
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={onClose}>
      <div role="dialog" aria-label={`Cancel ${name}`} className="w-[440px] max-w-full rounded-xl bg-menu p-6" onClick={(e) => e.stopPropagation()}>
        {step === 0 && (
          <>
            <h2 className="text-xl leading-7">Deactivate membership?</h2>
            <p className={`mt-3 ${text}`}>
              If you cancel, your {name} benefits end on {ends}. You can resume anytime before then.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={onClose} className={flat}>
                Go back
              </button>
              <button onClick={() => setStep(1)} className={flat}>
                Continue to cancel
              </button>
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h2 className="text-xl leading-7">Why are you canceling?</h2>
            <div className="mt-4 space-y-1">
              {REASONS.map((r) => (
                <label key={r} className="flex h-10 cursor-pointer items-center gap-4 text-sm">
                  <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="size-5 accent-[#065fd4] dark:accent-[#3ea6ff]" />
                  {r}
                </label>
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setStep(0)} className={flat}>
                Back
              </button>
              <button onClick={() => setStep(2)} disabled={!reason} className={flat}>
                Next
              </button>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h2 className="text-xl leading-7">Cancel membership?</h2>
            <p className={`mt-3 ${text}`}>Your benefits continue until {ends}. After that, you won&apos;t be charged again.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={onClose} className={flat}>
                No, go back
              </button>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onCancel();
                  onClose();
                }}
                className={flat}
              >
                Yes, cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
