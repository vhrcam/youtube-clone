import { redirect } from "next/navigation";
import Unavailable from "@/components/Unavailable";
import { fullPremium } from "@/lib/premium";
import { restrictedMode } from "@/lib/restricted";
import { viewer } from "@/lib/session";
import { nextShorts, shortsStart } from "@/lib/shorts";
import { requestTime } from "@/lib/time";
import ShortsFeed from "./ShortsFeed";

export function ShortsSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-56px)] justify-center overflow-hidden pt-2">
      <div className="flex h-[calc(100dvh-96px)] pr-9">
        <div className="aspect-[9/16] h-full rounded-xl bg-skeleton" />
        <div className="ml-3 flex w-12 flex-col justify-end gap-[30px] pb-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="size-12 rounded-full bg-skeleton" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default async function ShortsPage({ id }: { id: Promise<string | null> }) {
  const [start, me, now, restricted] = await Promise.all([id, viewer(), requestTime(), restrictedMode()]);
  const first = start ? await shortsStart(start, me) : null;
  if (start && !first) return <Unavailable />;
  if (first && "watch" in first) redirect(`/watch?v=${first.watch}`);
  const lead = first && "short" in first ? [first.short] : [];
  const { items, more } = await nextShorts(me, lead.map((s) => s.id), now);
  return (
    <ShortsFeed
      key={start ?? ""}
      initial={[...lead, ...items]}
      more={more}
      gate={first && "screen" in first ? { screen: first.screen, path: `/shorts/${start}` } : null}
      me={{ signedIn: Boolean(me), name: me?.name ?? null, channel: me?.channel ?? null, fast: fullPremium(me) }}
      restricted={restricted}
    />
  );
}
