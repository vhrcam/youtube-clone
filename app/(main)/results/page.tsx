import type { Metadata } from "next";
import Link from "next/link";
import FeedAd from "@/components/ads/FeedAd";
import Chips from "@/components/home/Chips";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import ChannelResult from "@/components/search/ChannelResult";
import AlsoWatched from "@/components/search/AlsoWatched";
import PlaylistResult from "@/components/search/PlaylistResult";
import SearchFilters from "@/components/search/SearchFilters";
import { ShortsCard } from "@/components/video/VideoCard";
import VideoListItem from "@/components/video/VideoListItem";
import TopicPanel from "@/components/watch/TopicPanel";
import { feedAds } from "@/lib/ads";
import { relatedVideos } from "@/lib/feed";
import { searchPlaylists } from "@/lib/playlists";
import { searchChannels, searchVideos, spellCorrect, type SearchFilters as Filters } from "@/lib/search";
import { viewer } from "@/lib/session";
import { subscription } from "@/lib/subscriptions";
import { requestTime } from "@/lib/time";

const CHIPS = ["All", "Shorts", "Videos", "Unwatched", "Watched", "Recently uploaded"];

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export async function generateMetadata({ searchParams }: PageProps<"/results">): Promise<Metadata> {
  const q = one((await searchParams).search_query);
  return { title: q || "YouTube" };
}

const hasFilters = (f: Filters & { unsupported: boolean }) => Boolean(f.unsupported || f.type || f.date || f.duration || f.features?.length || f.sort === "popularity");

function filtersFrom(params: Params): Filters & { unsupported: boolean } {
  const type = one(params.type);
  const features = one(params.features).split(",").filter(Boolean);
  const known = ["live", "hd", "4k", "cc", "creativecommons", "location", "purchased"];
  return {
    type: (["video", "short", "channel", "playlist", "movie"].includes(type) ? type : undefined) as Filters["type"],
    date: (["today", "week", "month", "year"].includes(one(params.date)) ? one(params.date) : undefined) as Filters["date"],
    duration: (["short", "medium", "long"].includes(one(params.duration)) ? one(params.duration) : undefined) as Filters["duration"],
    features: features.filter((f) => known.includes(f)) as Filters["features"],
    sort: one(params.sort) === "popularity" ? "popularity" : "relevance",
    unsupported: features.some((f) => !known.includes(f)),
  };
}

function NoResults() {
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <div className="flex size-[120px] items-center justify-center rounded-full bg-chip text-muted">
        <Icon name="search" size={56} />
      </div>
      <h2 className="mt-6 text-xl font-bold">No results found</h2>
      <p className="mt-2 text-sm text-muted">Try different keywords or remove search filters</p>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/results">["searchParams"] }) {
  const [params, me, now] = await Promise.all([searchParams, viewer(), requestTime()]);
  const q = one(params.search_query).trim();
  const chip = CHIPS.includes(one(params.chip)) ? one(params.chip) : "All";
  const filters = filtersFrom(params);
  if (chip === "Shorts") filters.type = "short";
  if (chip === "Videos") filters.type = "video";
  if (chip === "Recently uploaded") filters.date = filters.date ?? "month";
  const signedIn = Boolean(me);
  const run = (query: string) =>
    Promise.all([filters.type === "channel" || filters.type === "playlist" ? { videos: [], shorts: [] } : searchVideos(query, me?.id ?? null, filters, now), chip === "All" ? searchChannels(query) : []]);
  let [found, channels] = filters.unsupported || !q ? [{ videos: [], shorts: [] }, []] : await run(q);
  const fix = q && !filters.unsupported && one(params.spell) !== "0" && found.videos.length < 3 ? await spellCorrect(q) : null;
  const corrected = fix ? await run(fix) : null;
  const showing = corrected && corrected[0].videos.length > found.videos.length ? fix : null;
  if (showing && corrected) [found, channels] = corrected;
  let videos = found.videos;
  if (chip === "Watched") videos = videos.filter((v) => v.progress != null);
  if (chip === "Unwatched") videos = videos.filter((v) => v.progress == null);
  const shownChannels = filters.type === "channel" || (chip === "All" && !hasFilters(filters)) ? (filters.type === "channel" ? await searchChannels(q) : channels) : [];
  const notifies = await Promise.all(shownChannels.map((c) => subscription(me?.id, c.id)));
  const shorts = chip === "All" || chip === "Shorts" ? found.shorts : [];
  const lists = !q || (filters.type !== "playlist" && (chip !== "All" || hasFilters(filters))) ? [] : await searchPlaylists(q, me?.id ?? null, filters.type === "playlist" ? 20 : 1);
  const empty = !videos.length && !shorts.length && !shownChannels.length && !lists.length;

  const shelf = shorts.length > 0 && (
    <section key="shorts" className="py-2">
      <div className="mb-4 flex items-center gap-2">
        <Icon name="shorts" className="text-[#ff0033]" />
        <h2 className="text-xl font-bold">Shorts</h2>
      </div>
      <div className="grid auto-rows-[0] grid-cols-[repeat(auto-fill,minmax(180px,1fr))] grid-rows-[auto] gap-x-4 overflow-hidden">
        {shorts.slice(0, 10).map((v) => (
          <ShortsCard key={v.id} video={v} signedIn={signedIn} now={now} />
        ))}
      </div>
    </section>
  );

  const rows = videos.map((v) => <VideoListItem key={v.id} video={v} now={now} signedIn={signedIn} description={v.description} badges={v.badges} moments={v.moments} />);
  const shown = new Set([...videos, ...shorts].map((v) => v.id));
  const also = chip === "All" && !hasFilters(filters) && videos[0] ? (await relatedVideos(videos[0].id, me?.id ?? null, { limit: 16 })).items.filter((v) => !shown.has(v.id) && !v.isShort).slice(0, 8) : [];
  const item = (v: (typeof also)[number]) => <VideoListItem key={v.id} video={v} now={now} signedIn={signedIn} />;
  if (also.length >= 3) rows.splice(Math.min(5, rows.length), 0, <AlsoWatched key="also" first={also.slice(0, 4).map(item)} rest={also.length > 4 ? also.slice(4).map(item) : null} />);
  rows.splice(Math.min(4, rows.length), 0, ...lists.map((l) => <PlaylistResult key={l.playlist.id} {...l} now={now} />));
  if (shelf) rows.splice(Math.min(3, rows.length), 0, shelf);
  const [ad] = q && chip === "All" && !hasFilters(filters) && videos[0] ? await feedAds("search", 1, videos[0].id) : [];

  return (
    <div className="mx-auto max-w-[1096px] px-6 pb-10">
      <div className="flex items-center gap-3 py-3">
        <div className="min-w-0 flex-1">
          <Chips chips={CHIPS} active={chip} />
        </div>
        <SearchFilters />
      </div>
      {showing && (
        <p className="pb-2 text-sm leading-6">
          Showing results for{" "}
          <Link href={`/results?search_query=${encodeURIComponent(showing)}`} className="font-medium text-blue italic">
            {showing}
          </Link>
          <br />
          Search instead for{" "}
          <Link href={`/results?search_query=${encodeURIComponent(q)}&spell=0`} className="text-blue">
            {q}
          </Link>
        </p>
      )}
      {q && chip === "All" && <TopicPanel text={showing ?? q} />}
      {empty ? (
        <NoResults />
      ) : (
        <div className="space-y-4 pt-2">
          {ad && <FeedAd ad={ad} layout="row" />}
          {shownChannels.map((c, i) => (
            <ChannelResult key={c.id} channel={c} notify={notifies[i]} signedIn={signedIn} own={me?.channel?.id === c.id} />
          ))}
          {shownChannels.length > 0 && rows.length > 0 && <div className="h-px bg-divider" />}
          {rows}
        </div>
      )}
    </div>
  );
}

export default function ResultsPage({ searchParams }: PageProps<"/results">) {
  return (
    <PageSuspense>
      <Results searchParams={searchParams} />
    </PageSuspense>
  );
}
