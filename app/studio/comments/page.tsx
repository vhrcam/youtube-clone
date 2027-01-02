import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import CommentFilterBar from "@/components/studio/comments/CommentFilterBar";
import CommentsInbox from "@/components/studio/comments/CommentsInbox";
import Mentions from "@/components/studio/comments/Mentions";
import ViewerPosts from "@/components/studio/comments/ViewerPosts";
import NoAccess from "@/components/studio/NoAccess";
import { tab as tabStyle, tabs } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { readFilters } from "@/lib/commentFilters";
import { viewerPosts } from "@/lib/posts";
import { channelMentions, studioComments, videoTitle } from "@/lib/studioComments";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel community" };

const TABS = [
  ["comments", "Comments"],
  ["posts", "Viewer posts"],
  ["mentions", "Mentions"],
] as const;

async function Community({ searchParams }: { searchParams: PageProps<"/studio/comments">["searchParams"] }) {
  const [me, params, now] = await Promise.all([access("view"), searchParams, requestTime()]);
  if (!me) return <NoAccess />;
  const { channel } = me;
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? "comments";
  const filters = readFilters(params);

  let content;
  if (tab === "posts") {
    content = <ViewerPosts key={filters.status} status={filters.status} first={await viewerPosts(channel.id, filters.status, me.id)} now={now} />;
  } else if (tab === "mentions") {
    content = <Mentions first={await channelMentions(channel)} now={now} />;
  } else {
    const [first, video] = await Promise.all([studioComments({ id: me.id, channelId: channel.id }, filters), filters.video ? videoTitle(filters.video, channel.id) : null]);
    content = (
      <CommentFilterBar filters={filters} video={video}>
        <CommentsInbox key={JSON.stringify(filters)} filters={filters} first={first} now={now} me={{ name: channel.name, avatar: channel.avatar }} />
      </CommentFilterBar>
    );
  }

  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Community</h1>
      <div className={`${tabs} mt-4`}>
        {TABS.map(([key, label]) => (
          <Link key={key} href={`/studio/comments${key === "comments" ? "" : `?tab=${key}`}`} aria-current={key === tab ? "page" : undefined} className={tabStyle(key === tab)}>
            {label}
          </Link>
        ))}
      </div>
      {content}
    </div>
  );
}

export default function StudioCommunity({ searchParams }: PageProps<"/studio/comments">) {
  return (
    <PageSuspense>
      <Community searchParams={searchParams} />
    </PageSuspense>
  );
}
