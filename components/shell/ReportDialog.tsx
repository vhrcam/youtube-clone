"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import { submitReport } from "@/lib/actions/report";

type Target = { videoId?: string; channelId?: string; commentId?: string; postId?: string };

export const openReport = (target: Target) => window.dispatchEvent(new CustomEvent<Target>("yt:report", { detail: target }));

const VIDEO_REASONS = [
  "Sexual content",
  "Violent or repulsive content",
  "Hateful or abusive content",
  "Harassment or bullying",
  "Harmful or dangerous acts",
  "Suicide, self-harm, or eating disorders",
  "Misinformation",
  "Child abuse",
  "Promotes terrorism",
  "Spam or misleading",
  "Legal issue",
  "Captions issue",
];

const OTHER_REASONS = ["Unwanted commercial content or spam", "Pornography or sexually explicit material", "Child abuse", "Hate speech or graphic violence", "Promotes terrorism", "Harassment or bullying", "Suicide or self injury", "Misinformation"];

export default function ReportDialog() {
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [step, setStep] = useState<"reason" | "details" | "signin">("reason");
  const [details, setDetails] = useState("");

  useEffect(() => {
    const open = (e: Event) => {
      setTarget((e as CustomEvent<Target>).detail);
      setReason(null);
      setDetails("");
      setStep("reason");
    };
    window.addEventListener("yt:report", open);
    return () => window.removeEventListener("yt:report", open);
  }, []);

  if (!target) return null;
  const reasons = target.videoId ? VIDEO_REASONS : OTHER_REASONS;
  const title = target.videoId ? "Report video" : target.commentId ? "Report comment" : target.postId ? "Report post" : "Report user";
  const close = () => setTarget(null);

  const send = async () => {
    if (!reason) return;
    const result = await submitReport(target, reason, details);
    if ("error" in result) return setStep("signin");
    close();
    toast("Thanks for reporting");
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={close}>
      <div role="dialog" aria-label={title} className="flex max-h-[calc(100vh-48px)] w-[460px] max-w-full flex-col rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
        <h2 className="px-6 pt-6 pb-4 text-xl font-bold">{step === "signin" ? "Need to report?" : title}</h2>
        <div className="flex-1 overflow-y-auto px-6">
          {step === "reason" &&
            reasons.map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-4 py-2 text-sm">
                <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="size-5 accent-blue" />
                {r}
              </label>
            ))}
          {step === "details" && (
            <>
              <p className="text-sm text-muted">Want to provide more details? (optional)</p>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value.slice(0, 500))}
                rows={5}
                placeholder="Provide additional details"
                className="mt-3 w-full resize-none rounded border border-input-border bg-transparent p-3 text-sm outline-none focus:border-blue"
              />
              <p className="text-right text-xs text-muted">{details.length}/500</p>
              <p className="mt-2 text-xs text-muted">Flagged content and users are reviewed by staff 24 hours a day, 7 days a week to determine whether they violate Community Guidelines.</p>
            </>
          )}
          {step === "signin" && <p className="text-sm text-muted">Sign in to report inappropriate content.</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 pt-4 pb-4">
          <button onClick={step === "details" ? () => setStep("reason") : close} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
            {step === "details" ? "Back" : "Cancel"}
          </button>
          {step === "reason" && (
            <button disabled={!reason} onClick={() => setStep("details")} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent">
              Next
            </button>
          )}
          {step === "details" && (
            <button onClick={send} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
              Report
            </button>
          )}
          {step === "signin" && (
            <Link href="/signin" onClick={close} className="flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
