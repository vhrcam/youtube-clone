"use client";

import { useCallback, useEffect, useState } from "react";
import { enqueue } from "@/components/player/queue";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { setWatchLater } from "@/lib/actions/playlists";
import { announceSaved, kidsOff } from "./events";
import SaveDialog from "./SaveDialog";
import ShareDialog from "./ShareDialog";

type Share = { videoId?: string; start?: number; short?: boolean; playlist?: { id: string; title: string; thumbnail: string | null; invite?: () => void }; clip?: { id: string; title: string } };

async function watchLater(videoId: string, on: boolean, showSignIn: () => void) {
  const result = await setWatchLater(videoId, on);
  if (result === "kids") return kidsOff();
  if (!result) return showSignIn();
  announceSaved(videoId, result.saved);
  if (on) toast("Saved to Watch later", { action: { label: "Undo", onClick: () => watchLater(videoId, false, showSignIn) } });
  else toast("Removed from Watch later");
}

export default function WatchDialogs() {
  const [share, setShare] = useState<Share | null>(null);
  const [save, setSave] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  const closeShare = useCallback(() => setShare(null), []);
  const closeSave = useCallback(() => setSave(null), []);
  const closeSignIn = useCallback(() => setSignIn(false), []);

  useEffect(() => {
    const detail = <T,>(e: Event) => (e as CustomEvent<T>).detail;
    const onShare = (e: Event) => setShare(detail<Share>(e));
    const onSave = (e: Event) => setSave(detail<{ videoId: string }>(e).videoId);
    const onWatchLater = (e: Event) => void watchLater(detail<{ videoId: string }>(e).videoId, true, () => setSignIn(true));
    window.addEventListener("yt:share", onShare);
    window.addEventListener("yt:save", onSave);
    const onQueue = (e: Event) => void enqueue(detail<{ videoId: string }>(e).videoId);
    window.addEventListener("yt:watch-later", onWatchLater);
    window.addEventListener("yt:queue", onQueue);
    return () => {
      window.removeEventListener("yt:queue", onQueue);
      window.removeEventListener("yt:share", onShare);
      window.removeEventListener("yt:save", onSave);
      window.removeEventListener("yt:watch-later", onWatchLater);
    };
  }, []);

  return (
    <>
      {share && (
        <ShareDialog
          key={share.clip?.id ?? share.videoId ?? share.playlist?.id}
          videoId={share.videoId}
          short={share.short}
          playlist={share.playlist}
          clip={share.clip}
          start={share.start}
          onClose={closeShare}
        />
      )}
      {save && <SaveDialog key={save} videoId={save} onClose={closeSave} />}
      {signIn && <SignInCard title="Want to watch this again later?" text="Sign in to add this video to a playlist." onClose={closeSignIn} />}
    </>
  );
}
