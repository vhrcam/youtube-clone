import Link from "next/link";
import Avatar from "@/components/Avatar";
import { formatViews } from "@/lib/format";
import type { ShortsSound } from "@/lib/sounds";
import TrackArt from "./TrackArt";

export default function SoundView({ sound, panel = false }: { sound: ShortsSound; panel?: boolean }) {
  const { source } = sound;
  const Heading = panel ? "h2" : "h1";
  const art = `mr-4 shrink-0 overflow-hidden rounded-lg ${panel ? "w-[72px]" : "w-[72px] min-[600px]:w-[120px]"}`;
  return (
    <>
      <header className={`flex items-center ${panel ? "p-4" : "p-6"}`}>
        {source ? (
          <Link href={`/shorts/${sound.id}`} aria-label="Go to video" className={art}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={source.thumbnail} alt="" className="aspect-[2/3] w-full object-cover" />
          </Link>
        ) : (
          <TrackArt icon={panel ? 32 : 48} className={`aspect-square ${art}`} />
        )}
        <div className="min-w-0">
          <Heading translate="no" className={`line-clamp-2 text-2xl leading-8 font-bold break-words ${panel ? "" : "min-[600px]:text-4xl min-[600px]:leading-[50px]"}`}>
            {source ? <Link href={`/shorts/${sound.id}`}>{sound.title}</Link> : sound.title}
          </Heading>
          <p className="flex h-8 items-center text-sm leading-5 font-medium text-muted">
            {source ? (
              <Link href={`/@${source.channel.handle}`} className="flex min-w-0 items-center gap-2 hover:text-text">
                <Avatar src={source.channel.avatar} name={source.channel.name} size={24} />
                <span className="truncate">{sound.by}</span>
              </Link>
            ) : (
              <span className="truncate">{sound.by}</span>
            )}
          </p>
        </div>
      </header>
      {sound.shorts.length ? (
        <div className={`grid ${panel ? "grid-cols-3 gap-px" : "grid-cols-[repeat(auto-fill,minmax(max(188px,calc((100%-20px)/6)),1fr))] gap-1 px-4 pb-10"}`}>
          {sound.shorts.map((s) => (
            <Link key={s.id} href={`/shorts/${s.id}`} title={s.title} aria-label={`${s.title}, ${formatViews(s.views)}`} className="relative block aspect-[2/3] bg-skeleton">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
              <span className="absolute inset-0 flex items-end bg-[linear-gradient(to_top,rgba(0,0,0,0.6),transparent_36px)] p-2 text-sm leading-5 text-white">{formatViews(s.views)}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="px-6 py-16 text-center text-sm text-muted">No Shorts use this sound yet</p>
      )}
    </>
  );
}
