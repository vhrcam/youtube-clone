import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ContentTable from "@/components/studio/ContentTable";
import NoChannel from "@/components/studio/NoChannel";
import PlaylistTable from "@/components/studio/PlaylistTable";
import PostTable from "@/components/studio/PostTable";
import { channelPosts } from "@/lib/posts";
import { viewer } from "@/lib/session";
import { studioPlaylists, studioVideos } from "@/lib/studio";
import { requestTime } from "@/lib/time";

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
  const tab = params.tab === "shorts" || params.tab === "live" || params.tab === "posts" || params.tab === "playlists" || params.tab === "podcasts" ? params.tab : "videos";
  const lists = tab === "playlists" || tab === "podcasts";
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";
  const posts = tab === "posts" ? (await channelPosts(me.channel.id, me.id, { limit: 100 })).items : [];
  const videos = lists || tab === "posts" ? [] : (await studioVideos(me.channel.id, tab)).filter((v) => !q || v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
  const playlists = lists ? (await studioPlaylists(me.id)).filter((p) => tab === "playlists" || p.format === "podcast") : [];
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Channel content</h1>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "videos" ? "/studio/content" : `/studio/content?tab=${key}`} className={`flex h-12 shrink-0 items-center border-b-[3px] px-6 text-[15px] ${tab === key ? "border-[#cc0000] font-medium" : "border-transparent text-muted hover:text-text"}`}>
            {label}
          </Link>
        ))}
      </div>
      {q && <p className="py-3 text-[13px] text-muted">Showing results for &quot;{q}&quot;</p>}
      <div className="overflow-x-auto">
        {tab === "posts" ? (
          <PostTable posts={posts} handle={me.channel.handle} />
        ) : lists ? (
          <PlaylistTable playlists={playlists} podcasts={tab === "podcasts"} />
        ) : (
          <ContentTable key={tab} videos={videos} now={await requestTime()} live={tab === "live"} />
        )}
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
