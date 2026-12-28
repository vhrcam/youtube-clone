"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { sharePlayable } from "@/components/watch/events";
import { MoreVertIcon, ShareIcon } from "@/components/watch/icons";
import { formatCount } from "@/lib/format";
import type { Playable } from "@/lib/playables";
import GameInfo from "./GameInfo";

export default function PlayableCard({ game, play = false }: { game: Playable; play?: boolean }) {
  const [menu, setMenu] = useState(false);
  const [info, setInfo] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeInfo = useCallback(() => setInfo(false), []);
  const box = useDismiss<HTMLDivElement>(menu, closeMenu);
  const href = `/playables/${game.id}`;
  const image = `/playables/${game.id}.jpg`;
  const run = (fn: () => void) => () => {
    closeMenu();
    fn();
  };

  return (
    <div>
      <Link href={href} aria-label={game.title} className="relative block overflow-hidden rounded-xl p-2" style={{ background: game.color }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="absolute inset-0 size-full scale-150 object-cover opacity-60 blur-2xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="relative aspect-[5/7] w-full rounded object-cover" />
        {play && (
          <span className="relative mt-2 flex h-10 items-center justify-center rounded-full text-sm font-medium" style={{ background: `color-mix(in srgb, ${game.color} 12%, white)`, color: game.color }}>
            Play
          </span>
        )}
      </Link>
      <div className="flex justify-between pt-2">
        <Link href={href} className="min-w-0 flex-1">
          <h3 className="truncate text-sm leading-5 font-medium">{game.title}</h3>
          <p className="text-xs leading-[18px] text-muted">{game.plays === 1 ? "1 play" : `${formatCount(game.plays)} plays`}</p>
        </Link>
        <div ref={box} className="relative">
          <button aria-label="More actions" aria-haspopup="menu" aria-expanded={menu} className="grid size-8 place-items-center rounded-full hover:bg-hover" onClick={() => setMenu(!menu)}>
            <MoreVertIcon className="size-6" />
          </button>
          {menu && (
            <MenuPanel className="top-full right-0 w-[200px]">
              <MenuItem icon={<ShareIcon className="size-6" />} onClick={run(() => sharePlayable(game))}>
                Share
              </MenuItem>
              <MenuItem icon={<Icon name="info" />} onClick={run(() => setInfo(true))}>
                View game info
              </MenuItem>
              <MenuItem icon={<Icon name="feedback" />} onClick={run(openFeedback)}>
                Send feedback
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      </div>
      {info && <GameInfo game={game} onClose={closeInfo} />}
    </div>
  );
}
