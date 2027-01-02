import type { Metadata } from "next";
import Comments from "@/components/comments/Comments";
import PageSuspense from "@/components/PageSuspense";
import PostCard from "@/components/posts/PostCard";
import Unavailable from "@/components/Unavailable";
import { isModerator } from "@/lib/community";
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
  const owner = post.community ?? post.channel;
  const mine = me?.channel?.id ?? null;
  const [emoji, member, moderator] = await Promise.all([
    channelEmoji(owner.id),
    mine === owner.id ? true : membership(me?.id, owner.id).then(Boolean),
    post.community && isModerator(owner.id, mine),
  ]);
  return (
    <div className="mx-auto w-full pt-[72px] pb-16 max-[791px]:px-4 max-[791px]:pt-6 min-[792px]:w-[min(1308px,round(down,100%-48px,218px))]">
      <div className="max-w-[642px]">
        <PostCard
          post={post}
          now={now}
          me={{ signedIn: Boolean(me), channelId: mine, canDelete: can(me?.role, "manage"), moderates: mine === owner.id ? "owner" : moderator ? "moderator" : null }}
          standalone
        />
      </div>
      {!post.locked && post.scheduledAt === null && (
        <section id="comments" className="mt-6 max-w-[836px]">
          <Comments
            kind="post"
            id={post.id}
            count={post.commentCount}
            mode={post.comments}
            owner={owner}
            me={{ signedIn: Boolean(me), name: me?.name ?? null, channel: me?.channel ?? null }}
            emoji={{ channelId: owner.id, channel: { name: owner.name, avatar: owner.avatar }, list: emoji, member }}
          />
        </section>
      )}
    </div>
  );
}

export default function Post({ params }: PageProps<"/post/[id]">) {
  return (
    <PageSuspense>
      <PostPage params={params} />
    </PageSuspense>
  );
}
