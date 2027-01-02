import Link from "next/link";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { formatCount } from "@/lib/format";
import type { Post } from "@/lib/posts";

export default function PostTile({ post, ago }: { post: Post; ago: string }) {
  const href = `/post/${post.id}`;
  const thumb = post.cover;
  return (
    <article data-post={post.id} className="flex h-[236px] flex-col rounded-xl border border-divider p-4">
      <div className="flex items-center gap-2 text-[13px]">
        <Link href={`/@${post.channel.handle}`} className="flex min-w-0 items-center gap-2">
          <Avatar src={post.channel.avatar} name={post.channel.name} size={24} />
          <span translate="no" className="truncate font-medium">{post.channel.name}</span>
        </Link>
        <span className="shrink-0 text-xs text-muted">{ago}</span>
      </div>
      <Link href={href} className="mt-2 flex min-h-0 flex-1 gap-3">
        <p className="line-clamp-6 min-w-0 flex-1 text-sm leading-5 whitespace-pre-wrap">
          <span translate="no">{post.text}</span>
          {post.poll && <span className="mt-1 block text-xs text-muted">{post.poll.quiz ? `Quiz • ${formatCount(post.poll.total)} answered` : `Poll • ${formatCount(post.poll.total)} votes`}</span>}
        </p>
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="size-[110px] shrink-0 rounded-lg object-cover" />
        )}
      </Link>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1">
          <Icon name="liked" size={18} />
          {formatCount(post.likes)}
        </span>
        <span className="flex items-center gap-1">
          <Icon name="comment" size={18} />
          {formatCount(post.commentCount)}
        </span>
      </div>
    </article>
  );
}
