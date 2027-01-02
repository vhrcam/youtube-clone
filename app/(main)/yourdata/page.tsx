import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";
import { dataSummary } from "@/lib/yourdata";

export const metadata: Metadata = { title: "Your data in YouTube" };

const card = "rounded-xl border border-divider px-6 py-5";
const link = "text-sm font-medium text-blue hover:underline";

function Tile({ icon, count, label, href }: { icon: IconName; count: number; label: string; href?: string }) {
  const body = (
    <>
      <Icon name={icon} className="text-muted" />
      <span className="mt-3 block text-2xl">{count.toLocaleString("en-US")}</span>
      <span className="block text-sm text-muted">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-lg p-4 hover:bg-hover">
      {body}
    </Link>
  ) : (
    <div className="p-4">{body}</div>
  );
}

function History({ title, paused, count, noun, text }: { title: string; paused: boolean; count: number; noun: string; text: string }) {
  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg">{title}</h2>
          <p className="mt-1 text-sm text-muted">{text}</p>
        </div>
        <span className={`flex h-7 shrink-0 items-center rounded-full px-3 text-xs font-medium ${paused ? "bg-chip" : "bg-blue/10 text-blue"}`}>{paused ? "Paused" : "On"}</span>
      </div>
      <p className="mt-4 text-sm">
        {count.toLocaleString("en-US")} {noun}
        {count === 1 ? "" : "s"} saved
      </p>
      <Link href="/feed/history" className={`mt-3 inline-block ${link}`}>
        Manage your {title}
      </Link>
    </section>
  );
}

async function YourData() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="yourData" title="See your data in YouTube" text="Sign in to see and download your YouTube activity" next="/yourdata" />;
  const channel = can(me.role, "own") ? me.channel : null;
  const d = await dataSummary(me.id, channel?.id ?? null);
  return (
    <div className="mx-auto max-w-[760px] px-6 pt-8 pb-16">
      <h1 className="text-[28px] leading-9">Your data in YouTube</h1>
      <p className="mt-2 text-sm text-muted">Your activity, the content you create, and the settings that save it</p>
      <div className="mt-8 flex flex-col gap-6">
        <section className={card}>
          <h2 className="text-lg">Your YouTube dashboard</h2>
          <p className="mt-1 text-sm text-muted">A summary of the data in your account and channel</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile icon="subscriptions" count={d.subscriptions} label="Subscriptions" href="/feed/channels" />
            <Tile icon="playlists" count={d.playlists} label="Playlists" href="/feed/playlists" />
            <Tile icon="liked" count={d.likes} label="Liked videos" href="/playlist?list=LL" />
            <Tile icon="history" count={d.history} label="Videos watched" href="/feed/history" />
            {channel && (
              <>
                <Tile icon="yourVideos" count={d.videos} label="Videos" href="/studio/content" />
                <Tile icon="comment" count={d.comments} label="Comments" href="/myactivity/page?page=youtube_comments" />
                <Tile icon="createPost" count={d.posts} label="Posts" href={`/@${channel.handle}/posts`} />
                <Tile icon="live" count={d.chat} label="Live chat messages" href="/myactivity/page?page=youtube_live_chat" />
              </>
            )}
          </div>
        </section>
        <History title="YouTube Watch History" paused={d.historyPaused} count={d.history} noun="video" text="The videos you watch help us recommend better videos and remember where you left off" />
        <History title="YouTube Search History" paused={d.searchPaused} count={d.searches} noun="search" text="Your searches help us suggest searches and show you better results" />
        <section className={card}>
          <h2 className="text-lg">Download your YouTube data</h2>
          <p className="mt-1 text-sm text-muted">Export a copy of your subscriptions, playlists, likes, comments, history, videos and posts as a JSON file.</p>
          <a href="/api/takeout" download className="mt-4 inline-flex h-9 items-center rounded-full bg-blue px-4 text-sm font-medium text-white dark:text-[#0f0f0f]">
            Download your data
          </a>
        </section>
      </div>
    </div>
  );
}

export default function YourDataPage() {
  return (
    <PageSuspense>
      <YourData />
    </PageSuspense>
  );
}
