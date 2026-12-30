"use client";

import { createContext, useContext, useState } from "react";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { notInterestedReason, undoHideChannel, undoNotInterested } from "@/lib/actions/feedback";

function TellUsWhy({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [reasons, setReasons] = useState<string[]>([]);
  useEscape(onClose);
  const toggle = (r: string) => setReasons((list) => (list.includes(r) ? list.filter((x) => x !== r) : [...list, r]));
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={onClose}>
      <div role="dialog" aria-label="Tell us why" className="w-[400px] max-w-full rounded-xl bg-menu p-6 text-left" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold">Tell us why</h2>
        <div className="mt-4 space-y-1">
          {(
            [
              ["watched", "I've already watched the video"],
              ["dislike", "I don't like the video"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center gap-4 py-2 text-sm">
              <input type="checkbox" checked={reasons.includes(key)} onChange={() => toggle(key)} className="size-5 accent-blue" />
              {label}
            </label>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
            Cancel
          </button>
          <button
            disabled={!reasons.length}
            onClick={async () => {
              await notInterestedReason(videoId, reasons);
              onClose();
              toast("Thanks for the feedback");
            }}
            className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent"
          >
            Submit
          </button>
        </div>
      </div>
    </div>
  );
}

type Kind = "video" | "channel";
const RemovableContext = createContext<((kind: Kind) => void) | null>(null);

export const useRemovable = () => useContext(RemovableContext);

export default function Removable({ children, videoId, channelId, vertical = false }: { children: React.ReactNode; videoId: string; channelId: string; vertical?: boolean }) {
  const [hidden, setHidden] = useState<Kind | null>(null);
  const [why, setWhy] = useState(false);
  if (!hidden) return <RemovableContext.Provider value={setHidden}>{children}</RemovableContext.Provider>;
  const undo = async () => {
    if (hidden === "video") await undoNotInterested(videoId);
    else await undoHideChannel(channelId);
    setHidden(null);
  };
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-xl bg-chip p-4 text-center ${vertical ? "aspect-[9/16]" : "aspect-video"}`}>
      <p className="text-sm font-medium">{hidden === "video" ? "Video removed" : "We won't recommend this channel to you again"}</p>
      <div className="flex gap-2">
        <button onClick={undo} className="h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
          Undo
        </button>
        {hidden === "video" && (
          <button onClick={() => setWhy(true)} className="h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
            Tell us why
          </button>
        )}
      </div>
      {why && <TellUsWhy videoId={videoId} onClose={() => setWhy(false)} />}
    </div>
  );
}
