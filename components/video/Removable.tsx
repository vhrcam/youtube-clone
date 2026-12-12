"use client";

import { createContext, useContext, useState } from "react";
import { undoHideChannel, undoNotInterested } from "@/lib/actions/feedback";

type Kind = "video" | "channel";
const RemovableContext = createContext<((kind: Kind) => void) | null>(null);

export const useRemovable = () => useContext(RemovableContext);

export default function Removable({ children, videoId, channelId, vertical = false }: { children: React.ReactNode; videoId: string; channelId: string; vertical?: boolean }) {
  const [hidden, setHidden] = useState<Kind | null>(null);
  if (!hidden) return <RemovableContext.Provider value={setHidden}>{children}</RemovableContext.Provider>;
  const undo = async () => {
    if (hidden === "video") await undoNotInterested(videoId);
    else await undoHideChannel(channelId);
    setHidden(null);
  };
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-xl bg-chip p-4 text-center ${vertical ? "aspect-[9/16]" : "aspect-video"}`}>
      <p className="text-sm font-medium">{hidden === "video" ? "Video removed" : "We won't recommend this channel to you again"}</p>
      <button onClick={undo} className="h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
        Undo
      </button>
    </div>
  );
}
