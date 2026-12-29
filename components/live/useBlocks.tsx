"use client";

import { useState } from "react";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/watch/Modal";
import { blockPerson } from "@/lib/actions/blocks";
import type { Viewing } from "./ChatPanel";

type Person = { id: string; handle: string };

export function useBlocks(signedIn: boolean) {
  const [blocked, setBlocked] = useState<string[]>([]);
  const [asking, setAsking] = useState<Person | null>(null);

  const set = async (p: Person, on: boolean) => {
    const result = await blockPerson(p.id, on);
    if (result.error) return toast(result.error);
    setBlocked((list) => (on ? [...list, p.id] : list.filter((id) => id !== p.id)));
    if (on) toast(`Blocked @${p.handle}`, { action: { label: "Undo", onClick: () => void set(p, false) } });
  };

  const viewing: Viewing = { report: (m) => openReport({ chatId: m.id }), block: signedIn ? (m) => setAsking(m.author) : undefined };

  return {
    heard: <T extends { author: Person }>(list: T[]) => (blocked.length ? list.filter((m) => !blocked.includes(m.author.id)) : list),
    viewing,
    dialog: asking && (
      <Confirm title={`Block @${asking.handle}?`} action="Block" onConfirm={() => set(asking, true)} onClose={() => setAsking(null)}>
        <p>You&apos;ll no longer see each other&apos;s messages in live chat or comments, or get each other&apos;s mentions.</p>
        <p>To unblock someone, go to People &amp; sharing in your Google Account.</p>
      </Confirm>
    ),
  };
}
