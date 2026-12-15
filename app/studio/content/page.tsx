import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ContentTable from "@/components/studio/ContentTable";
import NoChannel from "@/components/studio/NoChannel";
import PlaylistTable from "@/components/studio/PlaylistTable";
import { viewer } from "@/lib/session";
import { studioPlaylists, studioVideos } from "@/lib/studio";

export const metadata: Metadata = { title: "Channel content" };

const TABS = [
  ["videos", "Videos"],
  ["shorts", "Shorts"],
  ["live", "Live"],
  ["posts", "Posts"],
  ["playlists", "Playlists"],
  ["podcasts", "Podcasts"],
] as const;

async function Content({ searchParams }: { searchParams: PageProps<"/studio/content">["searchParams"] }) {
  const [me, params] = await Promise.all([viewer(), searchParams]);
  if (!me?.channel) return <NoChannel />;
  const tab = params.tab === "shorts" || params.tab === "playlists" || params.tab === "podcasts" ? params.tab : "videos";
  const lists = tab === "playlists" || tab === "podcasts";
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";
  const videos = lists ? [] : (await studioVideos(me.channel.id, tab === "shorts")).filter((v) => !q || v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
  const playlists = lists ? (await studioPlaylists(me.id)).filter((p) => tab === "playlists" || p.format === "podcast") : [];
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Channel content</h1>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        {TABS.map(([key, label]) => {
          const usable = key === "videos" || key === "shorts" || key === "playlists" || key === "podcasts";
          return usable ? (
            <Link key={key} href={key === "videos" ? "/studio/content" : `/studio/content?tab=${key}`} className={`flex h-12 shrink-0 items-center border-b-[3px] px-6 text-[15px] ${tab === key ? "border-[#cc0000] font-medium" : "border-transparent text-muted hover:text-text"}`}>
              {label}
            </Link>
          ) : (
            <span key={key} className="flex h-12 items-center border-b-[3px] border-transparent px-6 text-[15px] text-muted/60">
              {label}
            </span>
          );
        })}
      </div>
      {q && <p className="py-3 text-[13px] text-muted">Showing results for &quot;{q}&quot;</p>}
      <div className="overflow-x-auto">
        {lists ? <PlaylistTable playlists={playlists} podcasts={tab === "podcasts"} /> : <ContentTable videos={videos} />}
      </div>
    </div>
  );
}

export default function StudioContent({ searchParams }: PageProps<"/studio/content">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
