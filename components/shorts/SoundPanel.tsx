"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/comments/Comments";
import { LINE } from "@/components/comments/context";
import { Icon } from "@/components/icons";
import { loadSound } from "@/lib/actions/watch";
import type { ShortsSound } from "@/lib/sounds";
import SoundView from "./SoundView";

export default function SoundPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const [sound, setSound] = useState<ShortsSound | null>();

  useEffect(() => {
    let open = true;
    loadSound(id)
      .catch(() => null)
      .then((found) => open && setSound(found));
    return () => {
      open = false;
    };
  }, [id]);

  return (
    <div className="flex h-full flex-col">
      <div className={`flex h-[49px] shrink-0 items-center justify-end border-b px-4 ${LINE}`}>
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {sound ? <SoundView sound={sound} panel /> : sound === null ? <p className="px-6 py-16 text-center text-sm text-muted">This sound isn&apos;t available</p> : <Spinner />}
      </div>
    </div>
  );
}
