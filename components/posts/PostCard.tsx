"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { deletePost, reactToPost, votePoll } from "@/lib/actions/posts";
import JoinButton from "@/components/channel/JoinButton";
import MembersOnly from "@/components/video/MembersOnly";
import { formatCount, formatDuration, formatViews } from "@/lib/format";
import type { Post } from "@/lib/posts";

export default function PostCard({ post, ago, signedIn, own, standalone = false }: { post: Post; ago: string; signedIn: boolean; own: boolean; standalone?: boolean }) {
  const router = useRouter();
  const [reaction, setReaction] = useState(post.reaction);
  const [counts, setCounts] = useState({ likes: post.likes, dislikes: post.dislikes });
  const [poll, setPoll] = useState(post.poll);
  const [expanded, setExpanded] = useState(standalone);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const [gone, setGone] = useState(false);
  if (gone) return null;

  const react = async (value: 1 | -1) => {
    if (!signedIn) return setPrompt(value === 1 ? "like" : "dislike");
    const next = reaction === value ? 0 : value;
    setCounts((c) => ({ likes: c.likes + (next === 1 ? 1 : 0) - (reaction === 1 ? 1 : 0), dislikes: c.dislikes + (next === -1 ? 1 : 0) - (reaction === -1 ? 1 : 0) }));
    setReaction(next);
    await reactToPost(post.id, next);
  };

  const vote = async (option: number) => {
    if (!signedIn) return setPrompt("vote");
    if (!poll || (poll.quiz && poll.mine != null)) return;
    const options = poll.options.map((o, i) => ({ ...o, votes: o.votes + (i === option ? 1 : 0) - (i === poll.mine ? 1 : 0) }));
    const next = { ...poll, options, total: options.reduce((sum, o) => sum + o.votes, 0), mine: option };
    setPoll(next);
    const result = await votePoll(post.id, option);
    if (result && next.quiz) setPoll({ ...next, quiz: result });
  };

  const long = post.text.length > 280 || post.text.split("\n").length > 4;
  const href = `/post/${post.id}`;

  return (
    <article className="rounded-xl border border-divider p-4">
      <div className="flex gap-3">
        <Link href={`/@${post.channel.handle}`} className="shrink-0">
          <Avatar src={post.channel.avatar} name={post.channel.name} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start">
            <p className="flex-1 text-[13px] leading-[18px]">
              <Link href={`/@${post.channel.handle}`} className="font-medium">
                {post.channel.name}
              </Link>{" "}
              <Link href={href} className="text-muted hover:text-text">
                {ago}
                {post.edited ? " (edited)" : ""}
              </Link>
            </p>
            <div ref={menuRef} className="relative -mt-2 -mr-2">
              <button aria-label="Action menu" onClick={() => setMenu(!menu)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="more" />
              </button>
              {menu && (
                <MenuPanel className="top-10 right-0 w-max min-w-[160px]">
                  {own ? (
                    <MenuItem
                      icon={<Icon name="trash" />}
                      onClick={async () => {
                        closeMenu();
                        await deletePost(post.id);
                        toast("Post deleted");
                        if (standalone) router.push(`/@${post.channel.handle}/posts`);
                        else setGone(true);
                      }}
                    >
                      Delete
                    </MenuItem>
                  ) : (
                    <MenuItem
                      icon={<Icon name="flag" />}
                      onClick={() => {
                        closeMenu();
                        openReport({ postId: post.id });
                      }}
                    >
                      Report
                    </MenuItem>
                  )}
                </MenuPanel>
              )}
            </div>
          </div>
          {post.membersOnly && <MembersOnly className="mt-1" />}
          {post.locked && (
            <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl bg-chip px-4 py-4">
              <Icon name="lock" className="shrink-0 text-muted" />
              <p className="min-w-[200px] flex-1 text-sm">Join this channel to get access to members-only content like this post, and other exclusive perks.</p>
              <JoinButton channel={{ id: post.channel.id, name: post.channel.name }} signedIn={signedIn} />
            </div>
          )}
          {post.text && (
            <div className="mt-1 text-sm leading-5">
              <p className={`whitespace-pre-wrap ${expanded ? "" : "line-clamp-4"}`}>{post.text}</p>
              {long && !expanded && (
                <button onClick={() => setExpanded(true)} className="mt-1 text-sm font-medium text-muted hover:text-text">
                  Read more
                </button>
              )}
            </div>
          )}
          {post.image && (
            <Link href={href} className="mt-3 block max-w-[560px] overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.image} alt="" className="w-full object-cover" />
            </Link>
          )}
          {poll && (
            <div className="mt-3 max-w-[560px] space-y-2">
              <p className="text-xs text-muted">
                {poll.quiz && "Quiz • "}
                {poll.total.toLocaleString("en-US")} {poll.quiz ? "answer" : "vote"}
                {poll.total === 1 ? "" : "s"}
              </p>
              {poll.options.map((o, i) => {
                const pct = poll.total ? Math.round((o.votes / poll.total) * 100) : 0;
                const voted = poll.mine != null || poll.quiz?.answer != null;
                const right = poll.quiz?.answer === i;
                const wrong = poll.quiz != null && poll.mine === i && !right && poll.quiz.answer != null;
                return (
                  <button
                    key={i}
                    onClick={() => vote(i)}
                    disabled={Boolean(poll.quiz && voted)}
                    className={`relative flex h-10 w-full items-center gap-2 overflow-hidden rounded-lg border px-4 text-left text-sm ${right ? "border-[#2ba640] font-medium" : wrong ? "border-[#cc0000] font-medium" : poll.mine === i ? "border-text font-medium" : "border-divider enabled:hover:bg-hover"}`}
                  >
                    {voted && <span className={`absolute inset-y-0 left-0 ${right ? "bg-[#2ba640]/20" : wrong ? "bg-[#cc0000]/15" : "bg-chip-hover"}`} style={{ width: `${pct}%` }} />}
                    {right && <Icon name="check" size={18} className="relative text-[#2ba640]" />}
                    {wrong && <Icon name="close" size={18} className="relative text-[#cc0000]" />}
                    <span className="relative flex-1">{o.text}</span>
                    {voted && <span className="relative">{pct}%</span>}
                  </button>
                );
              })}
              {poll.quiz?.explanation && (
                <div className="rounded-lg bg-chip p-3 text-sm">
                  <p className="font-medium">Explanation</p>
                  <p className="mt-1 whitespace-pre-line text-muted">{poll.quiz.explanation}</p>
                </div>
              )}
            </div>
          )}
          {post.video && (
            <Link href={`/watch?v=${post.video.id}`} className="mt-3 flex max-w-[560px] gap-3 rounded-xl border border-divider p-2 hover:bg-hover">
              <span className="relative w-[160px] shrink-0 overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.video.thumbnail} alt="" className="aspect-video w-full object-cover" />
                <span className="absolute right-1 bottom-1 rounded px-1 text-xs font-medium text-white [background:rgba(0,0,0,0.6)]">{formatDuration(post.video.duration)}</span>
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-medium">{post.video.title}</span>
                <span className="mt-1 block text-xs text-muted">{post.video.channel.name}</span>
                <span className="block text-xs text-muted">{formatViews(post.video.views)}</span>
              </span>
            </Link>
          )}
          {!post.locked && (
            <div className="relative mt-2 -ml-2 flex items-center text-xs text-muted">
              <button aria-label="Like this post" aria-pressed={reaction === 1} onClick={() => react(1)} className="flex size-8 items-center justify-center rounded-full text-text hover:bg-hover">
                <Icon name={reaction === 1 ? "likedFilled" : "liked"} size={20} />
              </button>
              {counts.likes > 0 && <span className="mr-2">{formatCount(counts.likes)}</span>}
              <button aria-label="Dislike this post" aria-pressed={reaction === -1} onClick={() => react(-1)} className="flex size-8 items-center justify-center rounded-full text-text hover:bg-hover">
                <Icon name={reaction === -1 ? "thumbDownFilled" : "thumbDown"} size={20} />
              </button>
              {!standalone && (
                <Link href={href} aria-label="Comments" className="ml-2 flex h-8 items-center gap-1.5 rounded-full px-2 text-text hover:bg-hover">
                  <Icon name="comment" size={20} />
                  {post.commentCount > 0 && <span className="text-xs text-muted">{formatCount(post.commentCount)}</span>}
                </Link>
              )}
              {prompt && (
                <div className="absolute top-9 left-0 z-50">
                  <SignInCard title={prompt === "vote" ? "Want to vote?" : prompt === "like" ? "Like this post?" : "Don't like this post?"} text={prompt === "vote" ? "Sign in to vote in this poll." : "Sign in to make your opinion count."} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
