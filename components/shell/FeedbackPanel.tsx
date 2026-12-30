"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { sendFeedback } from "@/lib/actions/feedback";

export const openFeedback = () => window.dispatchEvent(new CustomEvent("yt:feedback"));

export default function FeedbackPanel() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const show = () => {
      setText("");
      setOpen(true);
    };
    window.addEventListener("yt:feedback", show);
    return () => window.removeEventListener("yt:feedback", show);
  }, []);

  useEscape(() => setOpen(false), open);

  if (!open) return null;
  return (
    <aside role="dialog" aria-label="Send feedback to YouTube" className="fixed inset-y-0 right-0 z-[2300] flex w-[min(400px,100vw)] flex-col bg-menu shadow-[0_0_24px_rgba(0,0,0,0.3)]">
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-divider pr-2 pl-6">
        <h2 className="flex-1 text-[22px] leading-7">Send feedback to YouTube</h2>
        <button aria-label="Close" onClick={() => setOpen(false)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <label className="block text-sm font-medium" htmlFor="feedback-text">
          Describe your feedback (required)
        </label>
        <textarea
          id="feedback-text"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 5000))}
          placeholder="Tell us what prompted this feedback…"
          className="mt-2 h-44 w-full resize-none rounded-lg border border-divider bg-transparent p-3 text-sm leading-5 outline-none focus:border-blue"
        />
        <p className="mt-1 text-xs text-muted">Please don&apos;t include any sensitive information</p>
        <p className="mt-6 text-xs leading-[18px] text-muted">
          Some account and system information may be sent to YouTube. We will use it to fix problems and improve our services, subject to our Privacy Policy and
          Terms of Service. We may email you for more information or updates.
        </p>
      </div>
      <div className="flex shrink-0 justify-end border-t border-divider px-6 py-4">
        <button
          disabled={!text.trim() || sending}
          onClick={async () => {
            setSending(true);
            const result = await sendFeedback(text, location.pathname);
            setSending(false);
            if ("ok" in result) {
              setOpen(false);
              toast("Thanks for your feedback");
            }
          }}
          className="h-9 rounded-full bg-blue px-6 text-sm font-medium text-white disabled:bg-chip disabled:text-muted"
        >
          Send
        </button>
      </div>
    </aside>
  );
}
