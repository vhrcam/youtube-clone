import type { Metadata } from "next";
import { Suspense } from "react";
import Comments from "@/components/comments/Comments";
import PostCard from "@/components/posts/PostCard";
import Unavailable from "@/components/Unavailable";
import { formatAgo } from "@/lib/format";
import { channelEmoji, membership } from "@/lib/memberships";
import { getPost } from "@/lib/posts";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";
import { postTags } from "@/lib/share";
import { requestTime } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/post/[id]">): Promise<Metadata> {
  const post = await getPost((await params).id, null);
  return post ? postTags(post) : { title: "This page isn't available" };
}

async function PostPage({ params }: { params: PageProps<"/post/[id]">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, viewer(), requestTime()]);
  const post = await getPost(id, me?.id ?? null);
  if (!post) return <Unavailable />;
  const own = me?.channel?.id === post.channel.id;
  const [emoji, member] = await Promise.all([channelEmoji(post.channel.id), own ? true : membership(me?.id, post.channel.id).then(Boolean)]);
  return (
    <div className="mx-auto max-w-[1138px] px-6 pt-6 pb-16 *:max-w-[642px]">
      <PostCard post={post} ago={formatAgo(post.createdAt, now)} signedIn={Boolean(me)} own={own} canDelete={can(me?.role, "manage")} standalone />
      {!post.locked && post.scheduledAt === null && (
        <section id="comments" className="mt-6">
          <Comments
            postId={post.id}
            count={post.commentCount}
            mode={post.comments}
            owner={post.channel}
            me={{ signedIn: Boolean(me), name: me?.name ?? null, channel: me?.channel ?? null }}
            emoji={{ channelId: post.channel.id, channel: { name: post.channel.name, avatar: post.channel.avatar }, list: emoji, member }}
          />
        </section>
      )}
    </div>
  );
}

export default function Post({ params }: PageProps<"/post/[id]">) {
  return (
    <Suspense>
      <PostPage params={params} />
    </Suspense>
  );
}
