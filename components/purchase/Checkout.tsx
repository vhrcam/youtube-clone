"use client";

import { useEffect, useState } from "react";
import { useEscape } from "@/components/studio/useEscape";
import { GOOGLE } from "@/lib/brand";
import { formatMoney } from "@/lib/supers";

export type CheckoutItem = {
  title: string;
  detail?: string;
  price: number;
  recurring?: "month" | "year";
  trial?: string;
  startsAt?: string;
  credit?: number;
  button?: string;
};

type Request = { item: CheckoutItem; resolve: (ok: boolean) => void };

export function openCheckout(item: CheckoutItem) {
  return new Promise<boolean>((resolve) => window.dispatchEvent(new CustomEvent<Request>("yt:checkout", { detail: { item, resolve } })));
}

const CARD = (
  <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="currentColor" aria-hidden>
    <path d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" />
  </svg>
);

const DONE = (
  <svg viewBox="0 0 24 24" className="size-12 text-[#01875f] dark:text-[#5bb974]" fill="currentColor" aria-hidden>
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
  </svg>
);

export default function CheckoutHost({ email }: { email: string | null }) {
  const [request, setRequest] = useState<Request | null>(null);
  const [stage, setStage] = useState<"review" | "paying" | "done">("review");

  useEffect(() => {
    const open = (e: Event) => {
      setStage("review");
      setRequest((e as CustomEvent<Request>).detail);
    };
    window.addEventListener("yt:checkout", open);
    return () => window.removeEventListener("yt:checkout", open);
  }, []);

  useEffect(() => {
    if (!request) return;
    const timer =
      stage === "paying"
        ? setTimeout(() => setStage("done"), 900)
        : stage === "done"
          ? setTimeout(() => {
              request.resolve(true);
              setRequest(null);
            }, 1100)
          : undefined;
    return () => clearTimeout(timer);
  }, [stage, request]);

  const cancel = () => {
    if (stage !== "review") return;
    request?.resolve(false);
    setRequest(null);
  };
  useEscape(cancel, request != null && stage === "review");

  if (!request) return null;
  const { item } = request;
  const per = item.recurring === "year" ? "/year" : item.recurring === "month" ? "/month" : "";
  const button = item.button ?? (item.recurring ? "Subscribe" : "Buy");

  return (
    <div className="fixed inset-0 z-[2400] flex items-center justify-center bg-black/60 p-4" onClick={cancel}>
      <div
        role="dialog"
        aria-label={`${GOOGLE} Play`}
        className="w-[448px] max-w-full overflow-hidden rounded-lg bg-white text-[#202124] shadow-[0_4px_16px_rgba(0,0,0,0.3)] dark:bg-[#303134] dark:text-[#e8eaed]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-black/10 px-6 py-4 dark:border-white/15">
          <span className="text-[18px] text-[#5f6368] dark:text-[#bdc1c6]">{GOOGLE} Play</span>
          {email && <span className="truncate text-xs text-[#5f6368] dark:text-[#bdc1c6]">{email}</span>}
        </div>
        {stage === "done" ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            {DONE}
            <p className="text-base font-medium">Payment successful</p>
          </div>
        ) : (
          <>
            <div className="px-6 pt-5 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p translate="no" className="text-base font-medium">{item.title}</p>
                  {item.detail && <p className="mt-0.5 text-sm text-[#5f6368] dark:text-[#bdc1c6]">{item.detail}</p>}
                </div>
                <p className="shrink-0 text-base font-medium">{item.trial ? formatMoney(0) : `${formatMoney(item.price)}${per}`}</p>
              </div>
              {item.trial ? (
                <p className="mt-3 text-sm text-[#5f6368] dark:text-[#bdc1c6]">
                  {item.trial} free trial. Starting {item.startsAt}: {formatMoney(item.price)}
                  {per}
                </p>
              ) : item.credit ? (
                <p className="mt-3 text-sm text-[#5f6368] dark:text-[#bdc1c6]">
                  {formatMoney(item.price - item.credit)} today, after a {formatMoney(item.credit)} credit for the rest of your current plan
                </p>
              ) : item.recurring ? (
                <p className="mt-3 text-sm text-[#5f6368] dark:text-[#bdc1c6]">Recurring payment. Starting today</p>
              ) : null}
            </div>
            <div className="flex items-center gap-4 border-y border-black/10 px-6 py-4 dark:border-white/15">
              {CARD}
              <span className="min-w-0 flex-1 text-sm">Test card, always approves</span>
            </div>
            <div className="px-6 pt-4 pb-5">
              <p className="text-xs leading-[18px] text-[#5f6368] dark:text-[#bdc1c6]">
                {item.recurring
                  ? `By tapping "${button}", you agree to recurring billing until you cancel. You can cancel anytime in Purchases and memberships.`
                  : `By tapping "${button}", you agree to pay ${formatMoney(item.price)} now. This purchase is non-refundable.`}
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button onClick={cancel} disabled={stage !== "review"} className="h-10 rounded-full px-5 text-sm font-medium text-[#01875f] hover:bg-[#01875f]/10 disabled:opacity-40 dark:text-[#5bb974]">
                  Cancel
                </button>
                <button
                  onClick={() => setStage("paying")}
                  disabled={stage !== "review"}
                  className="flex h-10 min-w-24 items-center justify-center rounded-full bg-[#01875f] px-6 text-sm font-medium text-white hover:bg-[#017350] dark:bg-[#5bb974] dark:text-[#202124]"
                >
                  {stage === "paying" ? <span className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white dark:border-black/30 dark:border-t-[#202124]" /> : button}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
