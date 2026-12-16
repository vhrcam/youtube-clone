"use client";

import { useEffect } from "react";
import { setInlinePlayback } from "./inlinePlayback";

export default function InlinePlaybackSync({ on }: { on: boolean }) {
  useEffect(() => setInlinePlayback(on), [on]);
  return null;
}
