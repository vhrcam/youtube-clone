"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import SignInCard from "@/components/SignInCard";
import { openJoin } from "./JoinDialog";

export default function JoinButton({ channel, signedIn, member = false, size = "md" }: { channel: { id: string; name: string }; signedIn: boolean; member?: boolean; size?: "md" | "lg" }) {
  const [card, setCard] = useState<HTMLElement | null>(null);
  return (
    <div className="shrink-0">
      <button
        onClick={(e) => (signedIn ? openJoin(channel.id) : setCard(card ? null : e.currentTarget))}
        aria-label={member ? `View perks for ${channel.name}` : `Join ${channel.name}`}
        className={`flex items-center gap-1.5 ${size === "lg" ? "h-10" : "h-9"} rounded-full bg-chip px-4 text-sm font-medium whitespace-nowrap hover:bg-chip-hover`}
      >
        {size === "lg" && <Icon name="joinStar" />}
        {member ? "View perks" : "Join"}
      </button>
      {card && <SignInCard anchor={card} title="Want to join this channel?" text="Sign in to become a member." onClose={() => setCard(null)} />}
    </div>
  );
}
