"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import { deletePost, setPostComments } from "@/lib/actions/posts";
import { formatCount, formatDate } from "@/lib/format";
import type { Post } from "@/lib/posts";
import { useCan } from "./Access";
import usePages from "./Pager";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";

const kindOf = (p: Post) => (p.poll ? (p.poll.quiz ? "Quiz" : p.cover ? "Image poll" : "Text poll") : p.images.length ? "Image" : p.video ? "Video" : p.playlist ? "Playlist" : "Text");

const visibilityOf = (p: Post): [IconName, string] => (p.scheduledAt !== null ? ["scheduled", "Scheduled"] : p.membersOnly ? ["community", "Members only"] : ["public", "Public"]);

export default function PostTable({ posts, handle }: { posts: Post[]; handle: string }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const canManage = useCan("manage");
  const [doomed, setDoomed] = useState<Post | null>(null);
  const [pending, start] = useTransition();
  const { shown, pager } = usePages(posts);

  if (!posts.length) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="createPost" size={96} className="text-muted" />
        <p className="mt-6 text-base">No posts yet</p>
        {canEdit && (
          <Link href={`/@${handle}/posts`} className={`${primary} mt-6`}>
            Create post
          </Link>
        )}
      </div>
    );
  }

  const remove = (post: Post) =>
    start(async () => {
      await deletePost(post.id);
      setDoomed(null);
      toast("Post deleted");
      router.refresh();
    });

  const switchComments = (post: Post) =>
    start(async () => {
      const on = post.comments === "off";
      await setPostComments(post.id, on);
      toast(on ? "Comments turned on" : "Comments turned off");
      router.refresh();
    });

  return (
    <>
      <div className="-mx-8 overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">Post</th>
              <th className="w-36 font-medium">Visibility</th>
              <th className="w-28 font-medium">Type</th>
              <th className="w-32 font-medium">Date</th>
              <th className="w-24 text-right font-medium">Comments</th>
              <th className="w-28 pr-8 text-right font-medium">Likes</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const [icon, visibility] = visibilityOf(p);
              const action = "flex size-9 items-center justify-center rounded-full hover:bg-hover";
              const comments = p.comments === "on" ? "Turn off comments" : "Turn on comments";
              return (
                <tr key={p.id} className="group h-[92px] border-b border-studio-border hover:bg-chip/50">
                  <td className="py-3 pl-8">
                    <div className="flex gap-4">
                      {p.cover && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.cover} alt="" className="h-[68px] w-[68px] shrink-0 rounded object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link href={`/post/${p.id}`} className="line-clamp-2 hover:underline">
                          {p.text || p.video?.title || p.playlist?.title || "Post"}
                        </Link>
                        <div className="-ml-2 flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                          <Link href={`/post/${p.id}`} aria-label="View on YouTube" title="View on YouTube" className={action}>
                            <Icon name="playSmall" size={20} />
                          </Link>
                          {canEdit && (
                            <button aria-label={comments} title={comments} disabled={pending} onClick={() => switchComments(p)} className={action}>
                              <Icon name="comment" size={20} />
                            </button>
                          )}
                          {canManage && (
                            <button aria-label="Delete" title="Delete" onClick={() => setDoomed(p)} className={action}>
                              <Icon name="trash" size={20} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="flex items-center gap-2">
                      <Icon name={icon} size={20} className="shrink-0" />
                      {visibility}
                    </span>
                  </td>
                  <td>{kindOf(p)}</td>
                  <td>
                    {formatDate(p.scheduledAt ?? p.createdAt)}
                    <span className="block text-xs text-muted">{p.scheduledAt === null ? "Published" : "Scheduled"}</span>
                  </td>
                  <td className="text-right">{p.comments === "off" ? "Off" : formatCount(p.commentCount)}</td>
                  <td className="pr-8 text-right">{formatCount(p.likes)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
      {doomed && (
        <StudioDialog
          title="Delete post"
          width={460}
          onClose={() => setDoomed(null)}
          actions={
            <>
              <button onClick={() => setDoomed(null)} className={secondary}>
                Cancel
              </button>
              <button disabled={pending} onClick={() => remove(doomed)} className={primary}>
                Delete
              </button>
            </>
          }
        >
          <p className="text-sm">Delete your post permanently?</p>
        </StudioDialog>
      )}
    </>
  );
}
