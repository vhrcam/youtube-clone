"use client";

import { useState } from "react";
import { Confirm } from "@/components/watch/Modal";
import { timeoutLabel, TIMEOUTS } from "@/lib/timeouts";

export default function TimeoutDialog({ handle, onPick, onClose }: { handle: string; onPick: (seconds: number) => Promise<void>; onClose: () => void }) {
  const [seconds, setSeconds] = useState(300);
  return (
    <Confirm title="Put user in timeout" action="Put in timeout" onConfirm={() => onPick(seconds)} onClose={onClose}>
      <p>
        <span translate="no">@{handle}</span> won&apos;t be able to send messages in this chat for the time you choose.
      </p>
      <div>
        {TIMEOUTS.map((value) => (
          <label key={value} className="flex cursor-pointer items-center gap-4 py-2 text-text">
            <input type="radio" name="timeout" checked={seconds === value} onChange={() => setSeconds(value)} className="size-5 accent-blue" />
            {timeoutLabel(value)}
          </label>
        ))}
      </div>
    </Confirm>
  );
}
