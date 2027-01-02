"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { submitReport } from "@/lib/actions/report";
import { SPAM_REASON } from "@/lib/reportReasons";

type Target = { videoId?: string; channelId?: string; commentId?: string; postId?: string; chatId?: string; perks?: boolean };

export const openReport = (...targets: Target[]) => window.dispatchEvent(new CustomEvent<Target[]>("yt:report", { detail: targets }));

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

const OTHER_REASONS = [SPAM_REASON, "Pornography or sexually explicit material", "Child abuse", "Hate speech or graphic violence", "Promotes terrorism", "Harassment or bullying", "Suicide or self injury", "Misinformation"];

const PERK_REASONS = ["Sexual content", "Violent content", "Hateful content", "Misleading offers", "Spam"];

function SignInToReport({ close }: { close: () => void }) {
  const next = typeof window === "undefined" ? "/" : location.pathname + location.search;
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={close}>
      <div role="dialog" aria-label="Need to report this?" className="relative w-[400px] max-w-full rounded-xl bg-menu px-6 pt-6 pb-6" onClick={(e) => e.stopPropagation()}>
        <button onClick={close} aria-label="Close" className="absolute top-2 right-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
        <h2 className="pr-8 text-xl leading-7 font-semibold">Need to report this?</h2>
        <p className="mt-2 text-sm leading-5">
          Sign in to report content that breaks our rules. You can also{" "}
          <a href="https://support.google.com/youtube/answer/9996224" target="_blank" rel="noreferrer" onClick={close} className="text-blue">
            report a legal issue
          </a>{" "}
          without signing in.
        </p>
        <div className="mt-6 flex gap-2">
          <button onClick={close} className="h-10 flex-1 rounded-full bg-chip text-sm font-medium hover:bg-chip-hover">
            Cancel
          </button>
          <Link href={`/signin?next=${encodeURIComponent(next)}`} onClick={close} className="flex h-10 flex-1 items-center justify-center rounded-full bg-cta text-sm font-medium text-cta-text">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ReportDialog({ signedIn }: { signedIn: boolean }) {
  const [targets, setTargets] = useState<Target[]>([]);
  const [reason, setReason] = useState<string | null>(null);
  const [step, setStep] = useState<"reason" | "details" | "signin">("reason");
  const [details, setDetails] = useState("");

  useEffect(() => {
    const open = (e: Event) => {
      setTargets((e as CustomEvent<Target[]>).detail);
      setReason(null);
      setDetails("");
      setStep(signedIn ? "reason" : "signin");
    };
    window.addEventListener("yt:report", open);
    return () => window.removeEventListener("yt:report", open);
  }, [signedIn]);

  const close = () => setTargets([]);
  useEscape(close, targets.length > 0);

  const [target] = targets;
  if (!target) return null;
  const reasons = target.videoId ? VIDEO_REASONS : target.perks ? PERK_REASONS : OTHER_REASONS;
  const kind = target.videoId ? "video" : target.commentId ? "comment" : target.postId ? "post" : target.chatId ? "message" : target.perks ? "perks" : "user";
  const title = `Report ${targets.length > 1 ? `${targets.length} ${kind}s` : kind}`;
  if (step === "signin") return <SignInToReport close={close} />;

  const send = async () => {
    if (!reason) return;
    const results = await Promise.all(targets.map((t) => submitReport(t, t.perks ? `Perks: ${reason}` : reason, details)));
    if (results.some((r) => "error" in r)) return setStep("signin");
    close();
    toast("Thanks for reporting");
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={close}>
      <div role="dialog" aria-label={title} className="flex max-h-[calc(100vh-48px)] w-[460px] max-w-full flex-col rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
        <h2 className="px-6 pt-6 pb-4 text-xl font-bold">{title}</h2>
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
        </div>
      </div>
    </div>
  );
}
