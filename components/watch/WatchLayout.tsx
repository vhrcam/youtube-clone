"use client";

import { type ReactNode, useLayoutEffect, useSyncExternalStore } from "react";
import { playerStore } from "@/components/player/store";

const CSS = `
.watch{--side:max(320px,27.5vw);--player:min(calc(100vw - 48px - var(--side)),calc((100vh - 216px) * 16 / 9));display:grid;grid-template-columns:1fr var(--player) var(--side) 1fr;grid-template-rows:auto auto 1fr;column-gap:16px;grid-template-areas:". player side ." ". info side ." ". comments side .";padding-bottom:24px}
.watch.theater{grid-template-areas:"player player player player" ". info side ." ". comments side ."}
.watch>.w-player{grid-area:player;min-width:0}.watch>.w-info{grid-area:info;min-width:0}.watch>.w-side{grid-area:side;min-width:0;padding-top:12px}.watch>.w-comments{grid-area:comments;min-width:0}
.watch .w-slot{position:relative;margin-top:12px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000}
.watch.theater .w-slot{margin-top:0;aspect-ratio:auto;height:min(calc(100vh - 169px),56.25vw);border-radius:0}
@media (max-width:1007px){
.watch,.watch.theater{grid-template-columns:minmax(0,1fr);grid-template-rows:none;column-gap:0;grid-template-areas:"player" "info" "side" "comments"}
.watch .w-slot,.watch.theater .w-slot{margin-top:0;border-radius:0;aspect-ratio:auto;height:min(56.25vw,calc(100vh - 169px))}
.watch>.w-info,.watch>.w-side,.watch>.w-comments{padding-left:16px;padding-right:16px}
}`;

type Props = { wide: boolean; player: ReactNode; info: ReactNode; side: ReactNode; comments: ReactNode };

export default function WatchLayout({ wide, player, info, side, comments }: Props) {
  const theater = useSyncExternalStore(playerStore.subscribe, () => playerStore.get().theater, () => wide);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("theater", theater);
    return () => document.documentElement.classList.remove("theater");
  }, [theater]);

  return (
    <div className={`watch ${theater ? "theater" : ""}`}>
      <style href="yt-watch-layout" precedence="default">
        {CSS}
      </style>
      <div className="w-player">{player}</div>
      <div className="w-info">{info}</div>
      <div className="w-side">{side}</div>
      <div className="w-comments">{comments}</div>
    </div>
  );
}
