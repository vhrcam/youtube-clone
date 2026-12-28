"use client";

import { useCallback, useState } from "react";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { ChevronDownIcon } from "@/components/watch/icons";
import type { Playable } from "@/lib/playables";
import PlayableCard from "./PlayableCard";

const SORTS = {
  "A to Z": (a: Playable, b: Playable) => a.title.localeCompare(b.title),
  "Z to A": (a: Playable, b: Playable) => b.title.localeCompare(a.title),
  Latest: (a: Playable, b: Playable) => b.published - a.published,
  Oldest: (a: Playable, b: Playable) => a.published - b.published,
};
type Sort = keyof typeof SORTS;

const chip = (on: boolean) => `h-8 rounded-lg px-3 text-sm font-medium ${on ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`;

export default function BrowseGames({ games, fresh }: { games: Playable[]; fresh: string[] }) {
  const [sort, setSort] = useState<Sort>("A to Z");
  const [onlyNew, setOnlyNew] = useState(false);
  const [menu, setMenu] = useState(false);
  const close = useCallback(() => setMenu(false), []);
  const box = useDismiss<HTMLDivElement>(menu, close);
  const shown = games.filter((g) => !onlyNew || fresh.includes(g.id)).sort(SORTS[sort]);

  return (
    <>
      <div className="col-span-full flex gap-2 pt-4">
        <div ref={box} className="relative">
          <button aria-haspopup="menu" aria-expanded={menu} className={`flex items-center gap-1 pr-1.5 ${chip(false)}`} onClick={() => setMenu(!menu)}>
            {sort}
            <ChevronDownIcon className="size-5" />
          </button>
          {menu && (
            <MenuPanel className="top-full left-0 mt-2 w-max min-w-28">
              {(Object.keys(SORTS) as Sort[]).map((name) => (
                <button
                  key={name}
                  role="menuitemradio"
                  aria-checked={name === sort}
                  className={`flex h-10 w-full items-center px-4 text-sm hover:bg-hover ${name === sort ? "bg-hover font-medium" : ""}`}
                  onClick={() => {
                    setSort(name);
                    close();
                  }}
                >
                  {name}
                </button>
              ))}
            </MenuPanel>
          )}
        </div>
        <button aria-pressed={!onlyNew} className={chip(!onlyNew)} onClick={() => setOnlyNew(false)}>
          All
        </button>
        <button aria-pressed={onlyNew} className={chip(onlyNew)} onClick={() => setOnlyNew(true)}>
          New
        </button>
      </div>
      {shown.map((g) => (
        <PlayableCard key={g.id} game={g} />
      ))}
      {!shown.length && <p className="col-span-full py-10 text-center text-sm text-muted">No new games right now</p>}
    </>
  );
}
