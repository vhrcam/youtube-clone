"use client";

import { type ReactNode, useLayoutEffect, useSyncExternalStore } from "react";
import { playerStore } from "@/components/player/store";
import Ambient from "./Ambient";

const CSS = `
.watch{--side:max(320px,27.5vw);--player:min(calc(100vw - 48px - var(--side)),calc((100vh - 216px) * 16 / 9));display:grid;grid-template-columns:1fr var(--player) var(--side) 1fr;grid-template-rows:auto auto 1fr;column-gap:16px;grid-template-areas:". player side ." ". info side ." ". comments side .";padding-bottom:24px}
.watch.theater{grid-template-areas:"player player player player" ". info side ." ". comments side ."}
.watch{overflow-x:clip}.watch>.w-player{grid-area:player;min-width:0;position:relative}.watch>.w-info{grid-area:info;min-width:0}.watch>.w-side{grid-area:side;min-width:0;padding-top:12px}.watch>.w-comments{grid-area:comments;min-width:0}
.watch.has-chat{--chat:max(596px,calc(var(--player) * 9 / 16 + 16px))}
.watch.has-chat:has(>.w-chat>[data-hidden]){--chat:40px}
.watch>.w-chat{position:relative;grid-area:side;min-width:0;align-self:start;margin-top:12px;height:var(--chat)}
.watch.has-chat>.w-side{padding-top:calc(var(--chat) + 28px)}
.watch{--panel:max(596px,calc(var(--player) * 9 / 16 + 16px))}
.watch>.w-panel{position:relative;grid-area:side;min-width:0;align-self:start;margin-top:12px;height:var(--panel)}
.watch>.w-panel:not(:has(>[data-open])){display:none}
.watch>.w-panel>[data-open]~[data-open]{display:none}
.watch:has(>.w-panel>[data-open])>.w-chat{display:none}
.watch:has(>.w-panel>[data-open])>.w-side{padding-top:calc(var(--panel) + 28px)}
@media (min-width:1008px){
.watch.theater.has-chat:not(:has(>.w-chat>[data-hidden],>.w-panel>[data-open])){padding-right:402px;grid-template-columns:0 minmax(0,1fr) 402px 0}
.watch.theater.has-chat:not(:has(>.w-chat>[data-hidden],>.w-panel>[data-open]))>.w-chat{position:fixed;top:56px;right:0;width:402px;height:calc(100vh - 56px);margin:0}
.watch.theater.has-chat:not(:has(>.w-chat>[data-hidden],>.w-panel>[data-open]))>.w-side{padding-top:12px}
}
.watch .w-slot{position:relative;margin-top:12px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000}
.watch.theater .w-slot{margin-top:0;aspect-ratio:auto;height:min(calc(100vh - 169px),56.25vw);border-radius:0}
@media (max-width:1007px){
.watch,.watch.theater{grid-template-columns:minmax(0,1fr);grid-template-rows:none;column-gap:0;grid-template-areas:"player" "info" "side" "comments"}
.watch .w-slot,.watch.theater .w-slot{margin-top:0;border-radius:0;aspect-ratio:auto;height:min(56.25vw,calc(100vh - 169px))}
.watch>.w-info,.watch>.w-side,.watch>.w-comments{padding-left:16px;padding-right:16px}
.watch.has-chat{--chat:596px;grid-template-areas:"player" "chat" "info" "side" "comments"}
.watch.has-chat>.w-chat{grid-area:chat;margin:24px 16px 4px}
.watch.has-chat>.w-side{padding-top:12px}
.watch{--panel:596px}
.watch:has(>.w-panel>[data-open]){grid-template-areas:"player" "panel" "info" "side" "comments"}
.watch>.w-panel{grid-area:panel;margin:24px 16px 4px}
.watch:has(>.w-panel>[data-open])>.w-side{padding-top:12px}
}`;

type Props = { wide: boolean; player: ReactNode; info: ReactNode; side: ReactNode; comments: ReactNode; chat?: ReactNode; panel?: ReactNode };

export default function WatchLayout({ wide, player, info, side, comments, chat, panel }: Props) {
  const theater = useSyncExternalStore(playerStore.subscribe, () => playerStore.get().theater, () => wide);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("theater", theater);
    return () => document.documentElement.classList.remove("theater");
  }, [theater]);

  return (
    <div className={`watch ${theater ? "theater" : ""} ${chat ? "has-chat" : ""}`}>
      <style href="yt-watch-layout" precedence="default">
        {CSS}
      </style>
      <div className="w-player">
        {player}
        <Ambient />
      </div>
      {chat && <div className="w-chat">{chat}</div>}
      {panel && <div className="w-panel">{panel}</div>}
      <div className="w-info">{info}</div>
      <div className="w-side">{side}</div>
      <div className="w-comments">{comments}</div>
    </div>
  );
}
