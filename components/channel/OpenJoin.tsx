"use client";

import { useEffect } from "react";
import { openJoin } from "./JoinDialog";

export default function OpenJoin({ channelId }: { channelId: string }) {
  useEffect(() => {
    const timer = setTimeout(() => openJoin(channelId), 0);
    return () => clearTimeout(timer);
  }, [channelId]);
  return null;
}
