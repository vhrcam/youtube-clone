import type { Metadata } from "next";
import Link from "next/link";
import Shelf from "@/components/channel/Shelf";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import BrowseGames from "@/components/playables/BrowseGames";
import PlayableCard from "@/components/playables/PlayableCard";
import { playables } from "@/lib/playables";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Playables" };

const TABS = ["Home", "Browse"];
const NEW = 30 * 86_400_000;
const grid = "grid grid-cols-[repeat(auto-fill,210px)] justify-center gap-x-1 px-6 max-[600px]:grid-cols-2 max-[600px]:gap-x-2 max-[600px]:px-3";

async function Playables({ searchParams }: PageProps<"/playables">) {
  const [{ tab }, me, games, now] = await Promise.all([searchParams, viewer(), playables(), requestTime()]);
  const active = TABS.find((t) => t.toLowerCase() === tab) ?? (me ? "Home" : "Browse");
  return (
    <div className="pb-10">
      <header className={`${grid} pt-6`}>
        <div className="col-span-full flex items-center gap-4">
          <span className="grid size-[72px] shrink-0 place-items-center rounded-full bg-[#ff0033] text-white">
            <Icon name="playables" size={36} />
          </span>
          <h1 className="text-4xl leading-[50px] font-bold">Playables</h1>
        </div>
      </header>
      <nav className={`${grid} mt-1 border-b border-divider`}>
        <div className="col-span-full flex gap-6">
          {TABS.map((t) => (
            <Link
              key={t}
              href={`/playables?tab=${t.toLowerCase()}`}
              aria-current={t === active ? "page" : undefined}
              className={`flex h-12 items-center border-b-2 text-base font-medium ${t === active ? "border-text" : "border-transparent text-muted hover:border-muted"}`}
            >
              {t}
            </Link>
          ))}
        </div>
      </nav>
      <div className={`${grid} gap-y-6`}>
        {active === "Browse" ? (
          <BrowseGames games={games} fresh={games.filter((g) => now - g.published < NEW).map((g) => g.id)} />
        ) : (
          <div className="col-span-full">
            <Shelf title="Popular" itemClass="-mr-1 w-[210px]" items={games.toSorted((a, b) => b.plays - a.plays).map((g) => <PlayableCard key={g.id} game={g} play />)} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function PlayablesPage(props: PageProps<"/playables">) {
  return (
    <PageSuspense>
      <Playables {...props} />
    </PageSuspense>
  );
}
