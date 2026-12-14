import type { Metadata } from "next";
import { Suspense } from "react";
import PostCard from "@/components/posts/PostCard";
import Unavailable from "@/components/Unavailable";
import { formatAgo } from "@/lib/format";
import { getPost } from "@/lib/posts";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/post/[id]">): Promise<Metadata> {
  const post = await getPost((await params).id, null);
  return { title: post ? `${post.channel.name}` : "This page isn't available" };
}

async function PostPage({ params }: { params: PageProps<"/post/[id]">["params"] }) {
  const [{ id }, me, now] = await Promise.all([params, viewer(), requestTime()]);
  const post = await getPost(id, me?.id ?? null);
  if (!post) return <Unavailable />;
  return (
    <div className="mx-auto max-w-[852px] px-6 pt-6 pb-16">
      <PostCard post={post} ago={formatAgo(post.createdAt, now)} signedIn={Boolean(me)} own={me?.id === post.ownerId} standalone />
      <section id="comments" className="mt-6">
        <h2 className="text-xl font-bold">
          {post.commentCount.toLocaleString("en-US")} Comment{post.commentCount === 1 ? "" : "s"}
        </h2>
      </section>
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
