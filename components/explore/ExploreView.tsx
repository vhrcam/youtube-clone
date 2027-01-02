import Link from "next/link";
import SubscribeButton from "@/components/channel/SubscribeButton";
import { Icon } from "@/components/icons";
import MovieCard from "@/components/movies/MovieCard";
import PostTile from "@/components/posts/PostTile";
import ProductCard from "@/components/shopping/ProductCard";
import PlaylistCard from "@/components/video/PlaylistCard";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { getChannel } from "@/lib/channels";
import type { Destination } from "@/lib/destinations";
import { explorePage, exploreShelf, shelfSlug } from "@/lib/explore";
import { formatAgo, formatAgoShort, formatCount, formatSubscribers } from "@/lib/format";
import { viewer } from "@/lib/session";
import { subscription } from "@/lib/subscriptions";
import { requestTime } from "@/lib/time";
import type { VideoCard as Card } from "@/lib/videos";
import { PanelHero, TopicHero, type HeroItem } from "./HeroCarousel";
import RichShelf from "./RichShelf";

function DestinationIcon({ d, size }: { d: Destination; size: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-[#ff0033] text-white" style={{ width: size, height: size }}>
      <Icon name={d.icon} size={Math.round(size * 0.5)} />
    </span>
  );
}

function Tabs({ d, active }: { d: Destination; active: string }) {
  if (!d.tabs) return null;
  return (
    <nav className="no-scrollbar flex gap-6 overflow-x-auto border-b border-divider px-6">
      {d.tabs.map((t, i) => (
        <Link
          key={t.slug}
          href={i === 0 ? d.path : `${d.path}?tab=${t.slug}`}
          className={`flex h-12 shrink-0 items-center border-b-2 text-base font-medium ${
            t.slug === active ? "border-text text-text" : "border-transparent text-muted hover:border-muted"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

const heroItem = (now: number) => (v: Card): HeroItem => ({
  id: v.id,
  title: v.title,
  image: v.thumbnail,
  thumb: v.thumbnail.replace("/hq720.jpg", "/mqdefault.jpg"),
  meta: `${v.channel.name} • ${v.live === "live" ? `${formatCount(v.watching ?? 0)} watching` : `${formatCount(v.views)} • ${formatAgoShort(v.publishedAt, now)}`}`,
  live: v.live === "live",
  channel: { name: v.channel.name, handle: v.channel.handle, avatar: v.channel.avatar, verified: v.channel.verified },
});

export default async function ExploreView({ d, tab, shelf = null }: { d: Destination; tab: string | null; shelf?: string | null }) {
  const me = await viewer();
  const now = await requestTime();
  const [page, full, channel] = await Promise.all([
    shelf ? null : explorePage(d, tab, me?.id ?? null, now),
    shelf ? exploreShelf(d, tab, shelf, me?.id ?? null, now) : null,
    d.channelId ? getChannel(d.channelId) : null,
  ]);
  const shelves = full ? [full] : (page?.shelves ?? []);
  const viewAll = (title: string) => `${d.path}?${new URLSearchParams({ ...(tab ? { tab } : {}), shelf: shelfSlug(title) })}`;
  const notify = channel ? await subscription(me?.id, channel.id) : null;
  const signedIn = Boolean(me);
  const hero = (page?.hero ?? []).map(heroItem(now));
  const activeTab = d.tabs ? (d.tabs.find((t) => t.slug === tab) ?? d.tabs[0]).slug : "";
  const subscribe = channel && me?.id !== channel.userId && (
    <SubscribeButton channel={{ id: channel.id, name: channel.name }} initial={notify} signedIn={signedIn} />
  );

  return (
    <div className="pb-10">
      {d.header === "topic" ? (
        <>
          <TopicHero items={hero} />
          <div className="bg-chip">
            <div className="flex items-center gap-6 px-6 py-4">
              <DestinationIcon d={d} size={80} />
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-2xl leading-8 font-bold">{d.name}</h1>
                {channel && <p className="text-sm leading-5 text-muted">{formatSubscribers(channel.subscriberCount)}</p>}
              </div>
              {subscribe}
            </div>
            <nav className="flex px-6">
              <span className="flex h-12 items-center border-b-2 border-text px-0.5 text-base font-medium">Home</span>
            </nav>
          </div>
        </>
      ) : d.header === "icon" ? (
        <div className="flex items-center gap-4 px-6 pt-4">
          <DestinationIcon d={d} size={72} />
          <h1 className="min-w-0 flex-1 truncate text-4xl leading-[50px] font-bold">{d.name}</h1>
          {subscribe}
        </div>
      ) : (
        <>
          <h1 className="px-6 pt-1 text-4xl leading-[50px] font-bold">{d.name}</h1>
          <Tabs d={d} active={activeTab} />
        </>
      )}
      {d.header === "icon" && hero.length > 0 && (
        <div className="px-6 pt-12">
          <PanelHero items={hero} />
        </div>
      )}
      <div className="px-6 pt-8">
        {shelves.map((s) =>
          s.kind === "videos" ? (
            <RichShelf
              key={s.title}
              title={s.title}
              full={Boolean(full)}
              href={full ? undefined : viewAll(s.title)}
              items={s.items.map((v) => <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} />)}
            />
          ) : s.kind === "shorts" ? (
            <RichShelf
              key={s.title}
              title={s.title}
              kind="shorts"
              full={Boolean(full)}
              icon={<Icon name="shorts" size={24} className="text-[#ff0033]" />}
              items={s.items.map((v) => <ShortsCard key={v.id} video={v} signedIn={signedIn} />)}
            />
          ) : s.kind === "movies" ? (
            <RichShelf
              key={s.title}
              title={s.title}
              kind="movies"
              full={Boolean(full) || tab === "purchased"}
              href={full || tab === "purchased" ? undefined : viewAll(s.title)}
              items={s.items.map((m) => <MovieCard key={m.id} movie={m} now={now} />)}
            />
          ) : s.kind === "products" ? (
            <RichShelf
              key={s.title}
              title={s.title}
              kind="products"
              full={Boolean(full)}
              href={full ? undefined : viewAll(s.title)}
              icon={<Icon name="shopping" size={24} />}
              items={s.items.map((p) => <ProductCard key={p.id} product={p} />)}
            />
          ) : s.kind === "playlists" ? (
            <RichShelf
              key={s.title}
              title={s.title}
              full={Boolean(full)}
              items={s.items.map((p) => <PlaylistCard key={p.id} playlist={p} showOwner unit={s.format === "podcast" ? "episode" : "lesson"} square={s.format === "podcast"} />)}
            />
          ) : (
            <RichShelf key={s.title} title={s.title} kind="posts" items={s.items.map((p) => <PostTile key={p.id} post={p} ago={formatAgo(p.createdAt, now)} />)} />
          ),
        )}
        {!shelves.length && !hero.length && <p className="py-20 text-center text-base text-muted">{tab === "purchased" ? "Movies you buy or rent show up here." : "There's nothing here yet."}</p>}
      </div>
    </div>
  );
}

export function ExploreSkeleton() {
  return (
    <div className="px-6 pt-4">
      <div className="flex items-center gap-4">
        <div className="size-[72px] rounded-full bg-skeleton" />
        <div className="h-9 w-48 rounded bg-skeleton" />
      </div>
      <div className="mt-12 grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}>
            <div className="aspect-video rounded-xl bg-skeleton" />
            <div className="mt-3 h-5 w-11/12 rounded bg-skeleton" />
            <div className="mt-2 h-5 w-2/3 rounded bg-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
}
