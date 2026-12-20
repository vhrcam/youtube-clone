"use client";

import Link from "next/link";
import { useState } from "react";
import { hypeVideo } from "@/lib/actions/hype";
import { formatCount } from "@/lib/format";
import type { HypeState } from "@/lib/hype";
import { HypeIcon } from "./icons";
import Modal, { CloseButton } from "./Modal";

const hypesLeft = (n: number) => (n === 1 ? "1 free hype left this week" : `${n} free hypes left this week`);

export default function HypeDialog({ videoId, channel, initial, onClose }: { videoId: string; channel: string; initial: HypeState; onClose: () => void }) {
  const [state, setState] = useState(initial);
  const [hyped, setHyped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hype = async () => {
    setBusy(true);
    const result = await hypeVideo(videoId);
    setBusy(false);
    if ("error" in result) return setError(result.error);
    setState(result.state);
    setHyped(true);
    window.dispatchEvent(new CustomEvent("yt:hyped", { detail: { videoId, state: result.state } }));
  };

  const note = error ?? state.reason;

  return (
    <Modal label="Hype" onClose={onClose} className="w-[400px]">
      <CloseButton onClick={onClose} />
      <div className="flex flex-col items-center px-6 pt-10 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-chip">
          <HypeIcon className="size-9" />
        </span>
        <h2 className="mt-4 text-xl font-bold">{hyped ? "You hyped this video" : "Hype this video"}</h2>
        {!hyped && <p className="mt-2 text-sm text-muted">Help {channel} get discovered. Each hype adds points so this video can climb the weekly leaderboard.</p>}
        <p className="mt-5 text-[32px] leading-10 font-bold">
          {hyped ? "+" : ""}
          {state.points.toLocaleString("en-US")}
        </p>
        <p className="text-sm text-muted">points</p>
        {hyped && (
          <p className="mt-4 text-sm">
            {formatCount(state.total)} hype points{state.rank ? ` • #${state.rank} hyped` : ""}
          </p>
        )}
        <p className={`mt-2 text-sm ${note && !hyped ? "text-text" : "text-muted"}`}>{note && !hyped ? note : hypesLeft(state.left)}</p>
      </div>
      <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
        {hyped ? (
          <>
            <Link href="/feed/hype" onClick={onClose} className="flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
              Leaderboard
            </Link>
            <button onClick={onClose} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
              Done
            </button>
          </>
        ) : (
          <>
            <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
              Cancel
            </button>
            <button onClick={hype} disabled={busy || Boolean(note)} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text disabled:bg-chip disabled:text-muted">
              Hype
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
