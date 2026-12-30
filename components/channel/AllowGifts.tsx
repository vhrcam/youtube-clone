"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { setAllowGifts } from "@/lib/actions/memberships";

export default function AllowGifts({ channel, signedIn, allowed }: { channel: { name: string; handle: string }; signedIn: boolean; allowed: boolean }) {
  const [open, setOpen] = useState(true);
  useEscape(() => setOpen(false), open);
  if (!open) return null;
  const flat = "flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover";
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={() => setOpen(false)}>
      <div role="dialog" aria-label="Allow gifts" className="w-[440px] max-w-full rounded-xl bg-menu p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl leading-7 font-semibold">{allowed ? "You're allowing gifts" : "Allow gift memberships?"}</h2>
        <p className="mt-3 text-sm leading-5 text-muted">
          {allowed
            ? `You can receive gift memberships from ${channel.name} and other channels you're subscribed to.`
            : `Get the chance to receive gift memberships from ${channel.name} and other channels you're subscribed to when someone sends gifts during a live stream or Premiere.`}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className={flat}>
            {allowed ? "Close" : "Not now"}
          </button>
          {!allowed &&
            (signedIn ? (
              <button
                onClick={async () => {
                  await setAllowGifts(true);
                  toast("You can now receive gift memberships");
                  setOpen(false);
                }}
                className={flat}
              >
                Allow
              </button>
            ) : (
              <Link href={`/signin?next=${encodeURIComponent(`/@${channel.handle}/allow_gifts`)}`} className={flat}>
                Sign in
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}
