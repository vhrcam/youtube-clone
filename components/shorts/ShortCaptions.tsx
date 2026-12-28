"use client";

import { type RefObject, useEffect, useState } from "react";
import CaptionLines from "@/components/player/CaptionLines";
import { captionBase, captionCss, type CaptionStyle, DEFAULT_STYLE } from "@/components/player/captionStyle";
import { stored } from "@/components/player/store";
import { type Cue, parseCues } from "@/lib/cues";

export default function ShortCaptions({ url, media, aspect }: { url: string; media: RefObject<HTMLVideoElement | null>; aspect: number }) {
  const [style] = useState<CaptionStyle>(() => ({ ...DEFAULT_STYLE, ...stored<Partial<CaptionStyle>>("player-caption-style", {}) }));
  const [cues, setCues] = useState<Cue[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [text, setText] = useState("");

  useEffect(() => {
    let live = true;
    fetch(url)
      .then((r) => (r.ok ? r.text() : ""))
      .then((file) => live && setCues(parseCues(file)));
    return () => {
      live = false;
    };
  }, [url]);

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => setSize({ w: contentRect.width, h: contentRect.height }));
    observer.observe(media.current!);
    return () => observer.disconnect();
  }, [media]);

  useEffect(() => {
    if (!cues.length) return;
    let frame = 0;
    const tick = () => {
      const time = media.current?.currentTime ?? 0;
      setText(cues.flatMap((c) => (c.start <= time && time < c.end ? c.text : [])).join("\n"));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [cues, media]);

  if (!text) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full mb-3 flex justify-center text-center leading-[normal]">
      <CaptionLines lines={text.split("\n")} css={captionCss(style, captionBase(size.w, size.h, aspect))} />
    </div>
  );
}
