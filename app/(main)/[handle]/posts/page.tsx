import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Chips from "@/components/home/Chips";
import PostCard from "@/components/posts/PostCard";
import PostComposer from "@/components/posts/PostComposer";
import Unavailable from "@/components/Unavailable";
import { formatAgo } from "@/lib/format";
import { membershipsOpen } from "@/lib/memberships";
import { channelPosts } from "@/lib/posts";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { channelFromParam } from "../data";

export async function generateMetadata({ params }: PageProps<"/[handle]/posts">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Posts({ params, searchParams }: PageProps<"/[handle]/posts">) {
  const [{ handle }, { cursor, view }, me, now] = await Promise.all([params, searchParams, viewer(), requestTime()]);
  const channel = await channelFromParam(handle);
  if (!channel) return <Unavailable />;
  const own = me?.channel?.id === channel.id;
  const scheduled = own && view === "Scheduled";
  const { items, next } = await channelPosts(channel.id, me?.id ?? null, { cursor: typeof cursor === "string" ? cursor : null, view: scheduled ? "scheduled" : "published" });
  return (
    <div className="max-w-[642px] space-y-6 pt-6">
      {own && (
        <>
          <PostComposer channel={me.channel!} members={await membershipsOpen(channel.id)} />
          <Chips chips={["Published", "Scheduled"]} active={scheduled ? "Scheduled" : "Published"} param="view" />
        </>
      )}
      {items.length ? (
        items.map((p) => <PostCard key={p.id} post={p} ago={formatAgo(p.createdAt, now)} signedIn={Boolean(me)} own={own} canDelete={can(me?.role, "manage")} />)
      ) : (
        <p className="py-16 text-center text-base text-muted">{scheduled ? "Posts you schedule appear here until they're published." : own ? "Posts appear here after you publish them." : "This channel hasn't posted yet"}</p>
      )}
      {next && (
        <Link href={`/@${channel.handle}/posts?cursor=${next}${scheduled ? "&view=Scheduled" : ""}`} className="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
          Show more
        </Link>
      )}
    </div>
  );
}

export default function ChannelPosts(props: PageProps<"/[handle]/posts">) {
  return (
    <Suspense>
      <Posts {...props} />
    </Suspense>
  );
}
