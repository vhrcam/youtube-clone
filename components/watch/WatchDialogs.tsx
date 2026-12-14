"use client";

import { useCallback, useEffect, useState } from "react";
import ShareDialog from "./ShareDialog";

type Share = { videoId: string; start?: number };

export default function WatchDialogs() {
  const [share, setShare] = useState<Share | null>(null);
  const closeShare = useCallback(() => setShare(null), []);

  useEffect(() => {
    const onShare = (e: Event) => setShare((e as CustomEvent<Share>).detail);
    window.addEventListener("yt:share", onShare);
    return () => window.removeEventListener("yt:share", onShare);
  }, []);

  return share && <ShareDialog key={share.videoId} videoId={share.videoId} start={share.start} onClose={closeShare} />;
}
