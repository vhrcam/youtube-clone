import type { Metadata } from "next";
import Shelf from "@/components/channel/Shelf";
import ChartsHeader, { chartsWidth } from "@/components/explore/ChartsHeader";
import { PanelHero, type HeroItem } from "@/components/explore/HeroCarousel";
import HypeCard from "@/components/explore/HypeCard";
import PageSuspense from "@/components/PageSuspense";
import { hypeDescriptions, hypeShelves } from "@/lib/charts";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Charts" };

async function Hype() {
  await requestTime();
  const me = await viewer();
  const shelves = await hypeShelves(me?.id ?? null);
  if (!shelves.length)
    return (
      <div className={`${chartsWidth} py-16 text-center`}>
        <p className="text-xl">No hyped videos yet this week</p>
        <p className="mt-2 text-sm text-muted">When viewers hype new videos from smaller creators, the most hyped ones show up here.</p>
      </div>
    );
  const top = shelves[0].entries.slice(0, 3);
  const text = await hypeDescriptions(top.map((e) => e.video.id));
  const hero: HeroItem[] = top.map(({ video: v }) => ({
    id: v.id,
    title: v.title,
    image: v.thumbnail,
    thumb: v.thumbnail.replace("/hq720.jpg", "/mqdefault.jpg"),
    meta: "",
    text: (text.get(v.id) ?? "").trim() || undefined,
    live: false,
    channel: { name: v.channel.name, handle: v.channel.handle, avatar: v.channel.avatar, verified: v.channel.verified },
  }));
  return (
    <div className={`${chartsWidth} pb-10`}>
      <div className="pt-6 pb-2">
        <PanelHero items={hero} />
      </div>
      {shelves.map((s) => (
        <Shelf
          key={s.id}
          title={s.title}
          href={`/playlist?list=${s.id}`}
          itemClass="w-[214px] pr-1!"
          items={s.entries.map((e) => <HypeCard key={e.video.id} video={e.video} rank={e.rank} signedIn={Boolean(me)} list={s.id} />)}
        />
      ))}
    </div>
  );
}

export default function HypePage() {
  return (
    <>
      <ChartsHeader active="/feed/hype" />
      <PageSuspense fallback={<div className={`${chartsWidth} pt-6`}><div className="aspect-[2.35/1] max-h-[490px] min-h-[320px] rounded-2xl bg-skeleton" /></div>}>
        <Hype />
      </PageSuspense>
    </>
  );
}
