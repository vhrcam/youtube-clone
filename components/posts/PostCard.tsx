"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import JoinButton from "@/components/channel/JoinButton";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import MembersOnly from "@/components/video/MembersOnly";
import { Linkified } from "@/components/watch/Description";
import { ShareIcon } from "@/components/watch/icons";
import { Confirm } from "@/components/watch/Modal";
import ShareDialog from "@/components/watch/ShareDialog";
import { dismissPost } from "@/lib/actions/feedback";
import { deletePost, editPost, moderatePosts, reactToPost } from "@/lib/actions/posts";
import { formatAgo, formatCount } from "@/lib/format";
import type { Post } from "@/lib/posts";
import { fromZoned, localZone, toZoned } from "@/lib/zones";
import { PostPlaylist, PostVideo } from "./PostAttachment";
import PostImages from "./PostImages";
import PostPoll from "./PostPoll";
import SchedulePicker from "./SchedulePicker";

export type PostViewer = { signedIn: boolean; channelId: string | null; canDelete: boolean; moderates?: "owner" | "moderator" | null };

const PROMPTS = {
  like: ["Like this post?", "Sign in to make your opinion count."],
  dislike: ["Don't like this post?", "Sign in to make your opinion count."],
  vote: ["Want to vote?", "Sign in to vote in this poll."],
};

const longDate = (ms: number) => new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

function EditForm({ post, onClose }: { post: Post; onClose: () => void }) {
  const router = useRouter();
  const [text, setText] = useState(post.text);
  const [when, setWhen] = useState(() => (post.scheduledAt === null ? null : toZoned(post.scheduledAt, localZone())));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const at = when && fromZoned(when);
      if (when && !at) return setError("Choose a date and time");
      const result = await editPost(post.id, { text, ...(at && { scheduledAt: at }) });
      if ("error" in result) return setError(result.error);
      router.refresh();
      onClose();
    });

  return (
    <div className="mt-1 space-y-3">
      <textarea
        autoFocus
        value={text}
        maxLength={5000}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(12, Math.max(3, text.split("\n").length))}
        aria-label="Post text"
        className="w-full resize-none rounded-lg border border-outline bg-transparent p-3 text-base leading-[22px] outline-none focus:border-text"
      />
      {when && <SchedulePicker value={when} onChange={setWhen} />}
      {error && (
        <p role="alert" className="text-sm text-[#cc0000]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
          Cancel
        </button>
        <button disabled={pending} onClick={save} className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-bg disabled:bg-chip disabled:text-muted">
          Save
        </button>
      </div>
    </div>
  );
}

export default function PostCard({ post, now, me, standalone = false, inCommunity = false }: { post: Post; now: number; me: PostViewer; standalone?: boolean; inCommunity?: boolean }) {
  const router = useRouter();
  const [reaction, setReaction] = useState(post.reaction);
  const [counts, setCounts] = useState({ likes: post.likes, dislikes: post.dislikes });
  const [expanded, setExpanded] = useState(standalone);
  const [prompt, setPrompt] = useState<{ for: keyof typeof PROMPTS; at: HTMLElement } | null>(null);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState<"edit" | "delete" | "share" | null>(null);
  const [gone, setGone] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  if (gone) return null;

  const { channel, video, playlist, scheduledAt, community } = post;
  const { signedIn, moderates } = me;
  const own = me.channelId === channel.id;
  const href = `/post/${post.id}`;
  const home = `/@${channel.handle}`;
  const long = post.text.length > 280 || post.text.split("\n").length > 4;
  const editable = own && (scheduledAt !== null || !post.poll);

  const ask = (action: keyof typeof PROMPTS, at: HTMLElement) => setPrompt(prompt?.at === at ? null : { for: action, at });

  const react = async (value: 1 | -1, at: HTMLElement) => {
    if (!signedIn) return ask(value === 1 ? "like" : "dislike", at);
    const next = reaction === value ? 0 : value;
    setCounts((c) => ({ likes: c.likes + (next === 1 ? 1 : 0) - (reaction === 1 ? 1 : 0), dislikes: c.dislikes + (next === -1 ? 1 : 0) - (reaction === -1 ? 1 : 0) }));
    setReaction(next);
    await reactToPost(post.id, next);
  };

  const remove = async () => {
    await deletePost(post.id);
    toast("Post deleted");
    if (standalone) return router.push(community ? `/@${community.handle}/community` : `${home}/posts`);
    setGone(true);
    router.refresh();
  };

  const takeAway = async (text: string, act: () => Promise<void>, undo: () => Promise<void>) => {
    setGone(true);
    await act();
    toast(text, {
      action: {
        label: "Undo",
        onClick: async () => {
          await undo();
          setGone(false);
        },
      },
    });
  };

  const hidePerson = async () => {
    setGone(true);
    await moderatePosts([post.id], "hide");
    toast("User hidden from channel");
    router.refresh();
  };

  const item = (icon: IconName, label: string, act: () => void) => (
    <MenuItem
      icon={<Icon name={icon} />}
      onClick={() => {
        closeMenu();
        act();
      }}
    >
      {label}
    </MenuItem>
  );

  return (
    <article data-post={post.id} className="grid grid-cols-[56px_minmax(0,1fr)_40px] rounded-xl border border-outline px-4 pt-4 pb-2">
      <Link href={home} tabIndex={-1} aria-hidden className="self-start justify-self-start sm:row-span-2">
        <Avatar src={channel.avatar} name={channel.name} size={40} />
      </Link>
      <p className="col-start-2 self-center text-xs leading-5 sm:self-start">
        {inCommunity && !community ? (
          <Link translate="no" href={home} className="mr-2 inline-flex h-5 items-center gap-1 rounded-full bg-text px-1.5 align-top font-medium text-bg">
            {channel.name}
            {channel.verified && <Icon name="verified" size={12} />}
          </Link>
        ) : (
          <Link translate="no" href={home} className="mr-2 font-medium">
            {channel.name}
          </Link>
        )}
        <Link href={href} className="text-muted hover:text-text" suppressHydrationWarning>
          {scheduledAt === null ? `${formatAgo(post.createdAt, now)}${post.edited ? " (edited)" : ""}` : `Scheduled for ${longDate(scheduledAt)}`}
        </Link>
      </p>
      <div ref={menuRef} className="relative col-start-3 row-start-1 h-10 sm:row-span-2">
        {(!own || editable || me.canDelete) && (
          <button aria-label="Action menu" onClick={() => setMenu(!menu)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="more" />
          </button>
        )}
        {menu && (
          <MenuPanel className="top-10 right-0 w-max min-w-[160px]">
            {editable && item("edit", "Edit", () => setOpen("edit"))}
            {own && me.canDelete && item("trash", "Delete", () => setOpen("delete"))}
            {!own && community && moderates === "owner" && item("trash", "Remove", () => takeAway("Post removed", () => moderatePosts([post.id], "remove"), () => moderatePosts([post.id], "approve")))}
            {!own && community && moderates === "moderator" && item("watchLater", "Hold in Studio", () => takeAway("Post held for review", () => moderatePosts([post.id], "hold"), () => moderatePosts([post.id], "approve")))}
            {!own && item("flag", "Report", () => openReport({ postId: post.id }))}
            {!own && inCommunity && signedIn && item("block", "Not interested", () => takeAway("Post hidden", () => dismissPost(post.id), () => dismissPost(post.id, false)))}
            {!own && community && moderates && item("minusCircle", "Hide from channel", hidePerson)}
          </MenuPanel>
        )}
      </div>
      <div className="col-span-3 mt-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:mt-0">
        {post.membersOnly && <MembersOnly className="mt-1" />}
        {post.locked && (
          <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl bg-chip px-4 py-4">
            <Icon name="lock" className="shrink-0 text-muted" />
            <p className="min-w-[200px] flex-1 text-sm">Join this channel to get access to members-only content like this post, and other exclusive perks.</p>
            <JoinButton channel={{ id: channel.id, name: channel.name }} signedIn={signedIn} />
          </div>
        )}
        {open === "edit" ? (
          <EditForm post={post} onClose={() => setOpen(null)} />
        ) : (
          post.text && (
            <div className="mt-0.5 text-base leading-[22px]">
              <p translate="no" className={`break-words whitespace-pre-wrap ${expanded ? "" : "line-clamp-4"}`}>
                <Linkified text={post.text} links={post.links} times={false} />
              </p>
              {long && !standalone && (
                <button onClick={() => setExpanded(!expanded)} className="mt-1 text-sm font-medium text-muted hover:text-text">
                  {expanded ? "Show less" : "Read more"}
                </button>
              )}
            </div>
          )
        )}
        <div className="mt-3 empty:hidden">
          {post.images.length > 0 && <PostImages images={post.images} href={href} />}
          {post.poll && <PostPoll postId={post.id} initial={post.poll} closed={scheduledAt !== null} onSignIn={signedIn ? null : (at) => ask("vote", at)} />}
          {video && <PostVideo video={video} now={now} signedIn={signedIn} />}
          {playlist && <PostPlaylist playlist={playlist} />}
        </div>
        {!post.locked && scheduledAt === null && (
          <div className="relative mt-1 -ml-2 flex h-10 items-center text-xs">
            <button aria-label="Like this post" aria-pressed={reaction === 1} onClick={(e) => react(1, e.currentTarget)} className="grid size-8 place-items-center rounded-full hover:bg-hover">
              <Icon name={reaction === 1 ? "likedFilled" : "liked"} />
            </button>
            {counts.likes > 0 && formatCount(counts.likes)}
            <button aria-label="Dislike this post" aria-pressed={reaction === -1} onClick={(e) => react(-1, e.currentTarget)} className="ml-2 grid size-8 place-items-center rounded-full hover:bg-hover">
              <Icon name={reaction === -1 ? "thumbDownFilled" : "thumbDown"} />
            </button>
            {!community && (
              <button aria-label="Share" onClick={() => setOpen("share")} className="ml-4 grid size-10 place-items-center rounded-full hover:bg-hover">
                <ShareIcon className="size-6" />
              </button>
            )}
            {!standalone &&
              post.comments === "on" &&
              (post.commentCount ? (
                <Link href={`${href}#comments`} aria-label={`${post.commentCount} comments`} className={`flex h-8 items-center gap-1 rounded-full px-3 font-medium hover:bg-hover ${community ? "ml-2" : "ml-4"}`}>
                  <Icon name="comment" size={18} />
                  {formatCount(post.commentCount)}
                </Link>
              ) : (
                <Link href={`${href}#comments`} aria-label="Comment" className={`grid size-10 place-items-center rounded-full hover:bg-hover ${community ? "ml-2" : "ml-4"}`}>
                  <Icon name="comment" />
                </Link>
              ))}
          </div>
        )}
        {prompt && <SignInCard anchor={prompt.at} title={PROMPTS[prompt.for][0]} text={PROMPTS[prompt.for][1]} onClose={() => setPrompt(null)} />}
      </div>
      {open === "share" && <ShareDialog post={{ id: post.id, title: post.text.split("\n")[0].slice(0, 100) || channel.name, image: post.cover }} onClose={() => setOpen(null)} />}
      {open === "delete" && (
        <Confirm title="Delete post" action="Delete" onConfirm={remove} onClose={() => setOpen(null)}>
          <p>Delete your post permanently?</p>
        </Confirm>
      )}
    </article>
  );
}
