import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import PageSuspense from "@/components/PageSuspense";
import CommunityComposer from "@/components/posts/CommunityComposer";
import PostList from "@/components/posts/PostList";
import Unavailable from "@/components/Unavailable";
import { moreCommunityPosts } from "@/lib/actions/posts";
import { isModerator, postBlock } from "@/lib/community";
import { membershipsOpen } from "@/lib/memberships";
import { communityFaces, communityPosts, type CommunitySort } from "@/lib/posts";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { channelFromParam, COLUMN } from "../data";

const SORTS: [CommunitySort, string][] = [
  ["top", "Top"],
  ["newest", "Newest"],
  ["creator", "Creator posts"],
];

export async function generateMetadata({ params }: PageProps<"/[handle]/community">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.community ? `${channel.name}’s Community` : "This page isn't available" };
}

async function Community({ params, searchParams }: PageProps<"/[handle]/community">) {
  const [{ handle }, { sort: asked }, me, now] = await Promise.all([params, searchParams, viewer(), requestTime()]);
  const channel = await channelFromParam(handle);
  if (!channel?.community) return <Unavailable />;
  const sort = SORTS.find(([key]) => key === asked)?.[0] ?? "top";
  const mine = me?.channel ?? null;
  const own = mine?.id === channel.id;
  const [first, faces, block, moderator, members] = await Promise.all([
    communityPosts(channel.id, { id: me?.id ?? null, channelId: mine?.id ?? null }, { sort }),
    communityFaces(channel.id),
    me && mine ? postBlock(channel.id, { userId: me.id, channelId: mine.id }) : null,
    isModerator(channel.id, mine?.id),
    own && membershipsOpen(channel.id),
  ]);
  return (
    <div className={`${COLUMN} pt-6 pb-10`}>
      <header className="flex items-center gap-4">
        <Link href={`/@${channel.handle}`} aria-label={channel.name} className="shrink-0">
          <Avatar src={channel.avatar} name={channel.name} size={120} className="rounded-xl! max-sm:size-20! max-sm:text-[44px]!" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-4xl leading-[46px] font-bold max-sm:text-2xl max-sm:leading-8"><span translate="no">{channel.name}</span>’s Community</h1>
          <div className="mt-2 flex h-6 items-center text-sm text-muted">
            {faces.map((f, i) => (
              <Avatar key={i} src={f.avatar} name={f.name} size={26} className="-mr-2.5 border border-bg" />
            ))}
            <span className={faces.length ? "ml-[18px]" : ""}>Public</span>
          </div>
        </div>
      </header>
      <nav className="mt-5 flex gap-3">
        {SORTS.map(([key, label]) => (
          <Link
            key={key}
            href={`/@${channel.handle}/community${key === "top" ? "" : `?sort=${key}`}`}
            replace
            scroll={false}
            className={`rounded-lg px-3 text-sm leading-8 font-medium ${key === sort ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-4 max-w-[642px]">
        <CommunityComposer community={{ id: channel.id, wait: channel.community.wait }} me={mine} signedIn={Boolean(me)} block={block} members={members} />
        <div className="mt-12">
          {first.items.length ? (
            <PostList
              key={`${sort} ${first.items[0].id}`}
              first={first}
              more={moreCommunityPosts.bind(null, channel.id, sort)}
              now={now}
              me={{ signedIn: Boolean(me), channelId: mine?.id ?? null, canDelete: can(me?.role, "manage"), moderates: own ? "owner" : moderator ? "moderator" : null }}
              inCommunity
            />
          ) : (
            <p className="py-10 text-center text-muted">{sort === "creator" ? "This channel hasn't posted yet" : "No posts yet. Start the conversation."}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CommunityPage(props: PageProps<"/[handle]/community">) {
  return (
    <PageSuspense>
      <Community {...props} />
    </PageSuspense>
  );
}
