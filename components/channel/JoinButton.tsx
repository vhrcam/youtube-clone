"use client";

import { useCallback, useState } from "react";
import { useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { openJoin } from "./JoinDialog";

export default function JoinButton({ channel, signedIn, member = false, size = "md" }: { channel: { id: string; name: string }; signedIn: boolean; member?: boolean; size?: "md" | "lg" }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => (signedIn ? openJoin(channel.id) : setOpen(!open))}
        aria-label={member ? `View perks for ${channel.name}` : `Join ${channel.name}`}
        className={`${size === "lg" ? "h-10" : "h-9"} rounded-full border border-divider px-4 text-sm font-medium hover:border-transparent hover:bg-chip-hover`}
      >
        {member ? "View perks" : "Join"}
      </button>
      {open && (
        <div className={`absolute left-0 ${size === "lg" ? "top-12" : "top-11"}`}>
          <SignInCard title="Want to join this channel?" text="Sign in to become a member." />
        </div>
      )}
    </div>
  );
}
