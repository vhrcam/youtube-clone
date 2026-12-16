"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { deletePost } from "@/lib/actions/posts";
import { formatCount, formatDate } from "@/lib/format";
import type { Post } from "@/lib/posts";

const kindOf = (p: Post) => (p.poll ? "Poll" : p.image ? "Image" : p.video ? "Video" : "Text");

export default function PostTable({ posts, handle }: { posts: Post[]; handle: string }) {
  const router = useRouter();
  if (!posts.length) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="createPost" size={96} className="text-muted" />
        <p className="mt-6 text-[15px]">No posts yet</p>
        <Link href={`/@${handle}/posts`} className="mt-6 flex h-9 items-center rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
          Create post
        </Link>
      </div>
    );
  }
  return (
    <table className="w-full min-w-[800px] border-collapse text-left text-[13px]">
      <thead>
        <tr className="h-12 border-b border-studio-border text-xs text-muted">
          <th className="pl-4 font-medium">Post</th>
          <th className="w-28 font-medium">Type</th>
          <th className="w-32 font-medium">Date</th>
          <th className="w-24 text-right font-medium">Comments</th>
          <th className="w-24 pr-6 text-right font-medium">Likes</th>
        </tr>
      </thead>
      <tbody>
        {posts.map((p) => {
          const thumb = p.image ?? p.video?.thumbnail ?? null;
          return (
            <tr key={p.id} className="group h-[92px] border-b border-studio-border hover:bg-studio-bg">
              <td className="py-3 pl-4">
                <div className="flex gap-4">
                  {thumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className="h-[68px] w-[68px] shrink-0 rounded object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/post/${p.id}`} className="line-clamp-2 hover:underline">
                      {p.text || (p.poll ? p.poll.options.map((o) => o.text).join(" / ") : "Post")}
                    </Link>
                    <div className="-ml-2 hidden items-center group-hover:flex">
                      <Link href={`/post/${p.id}`} aria-label="View on YouTube" title="View on YouTube" className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                        <Icon name="playSmall" size={20} />
                      </Link>
                      <button
                        aria-label="Delete"
                        title="Delete"
                        onClick={async () => {
                          await deletePost(p.id);
                          toast("Post deleted");
                          router.refresh();
                        }}
                        className="flex size-9 items-center justify-center rounded-full hover:bg-hover"
                      >
                        <Icon name="trash" size={20} />
                      </button>
                    </div>
                  </div>
                </div>
              </td>
              <td>{kindOf(p)}</td>
              <td>{formatDate(p.createdAt)}</td>
              <td className="text-right">{formatCount(p.commentCount)}</td>
              <td className="pr-6 text-right">{formatCount(p.likes)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
