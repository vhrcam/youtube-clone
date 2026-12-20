"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { setPremiereReminder } from "@/lib/actions/premieres";

export default function NotifyMe({ videoId, initial, className = "" }: { videoId: string; initial: boolean; className?: string }) {
  const [on, setOn] = useState(initial);
  const toggle = async () => {
    const next = !on;
    setOn(next);
    const result = await setPremiereReminder(videoId, next);
    if ("error" in result && result.error) {
      setOn(!next);
      toast(result.error);
    }
  };
  return (
    <button onClick={toggle} className={`flex h-9 w-fit items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-medium ${on ? "bg-chip hover:bg-chip-hover" : "bg-cta text-cta-text"} ${className}`}>
      <Icon name={on ? "bellRing" : "bell"} size={20} />
      {on ? "Reminder on" : "Notify me"}
    </button>
  );
}
