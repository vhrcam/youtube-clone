import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import LibraryCard from "@/components/playlist/LibraryCard";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import SmallCard from "@/components/video/SmallCard";
import CreateChannelButton from "@/components/you/CreateChannelButton";
import Shelf from "@/components/you/Shelf";
import { channelVideos } from "@/lib/channels";
import { historyPage } from "@/lib/history";
import { libraryPlaylists, playlistEntries, watchLaterId } from "@/lib/playlists";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "You" };

async function You() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="account" title="Enjoy your favorite videos" text="Sign in to access videos that you've liked or saved" next="/feed/you" />;
  const now = await requestTime();
  const [history, library, later, liked, uploads] = await Promise.all([
    historyPage(me.id, { now, limit: 30 }),
    libraryPlaylists(me),
    watchLaterId(me.id).then((dbId) => playlistEntries({ kind: "watch_later", dbId }, me.id, 30)),
    playlistEntries({ kind: "liked", dbId: "LL" }, me.id, 30),
    me.channel ? channelVideos(me.channel.id, { viewerId: me.id, limit: 30 }) : [],
  ]);
  const videos = history.items.filter((v) => !v.isShort);
  const playlists = [library.liked, library.watchLater, ...library.owned, ...library.saved];
  const chip = "flex h-8 items-center gap-1.5 rounded-full bg-chip pr-3 pl-2 text-xs font-medium whitespace-nowrap hover:bg-chip-hover";

  return (
    <div className="mx-auto max-w-[1284px] px-6 pb-10">
      <div className="flex items-center gap-4 pt-6">
        <Avatar src={me.channel?.avatar ?? null} name={me.channel?.name ?? me.name} size={120} />
        <div className="min-w-0">
          <h1 translate="no" className="truncate text-4xl leading-[50px] font-bold">{me.channel?.name ?? me.name}</h1>
          <div className="mt-1 text-sm leading-5 text-muted">
            {me.channel ? (
              <>
                @{me.channel.handle} •{" "}
                <Link href={`/@${me.channel.handle}`} className="text-blue">
                  View channel
                </Link>
              </>
            ) : (
              <CreateChannelButton />
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/signin" className={chip}>
              <Icon name="switchAccount" size={20} />
              Switch account
            </Link>
            <Link href="/myaccount" className={chip}>
              <Icon name="account" size={20} />
              Google Account
            </Link>
          </div>
        </div>
      </div>
      {videos.length > 0 && (
        <Shelf title="History" href="/feed/history">
          {videos.map((v) => (
            <SmallCard key={v.id} video={v} now={now} signedIn />
          ))}
        </Shelf>
      )}
      <Shelf title="Playlists" href="/feed/playlists">
        {playlists.map((p) => (
          <LibraryCard key={p.id} card={p} saved={library.saved.includes(p)} now={now} />
        ))}
      </Shelf>
      {later.length > 0 && (
        <Shelf title="Watch later" count={library.watchLater.count} href="/playlist?list=WL">
          {later.map((v, i) => (
            <SmallCard key={v.id} video={v} now={now} signedIn href={`/watch?v=${v.id}&list=WL&index=${i + 1}`} />
          ))}
        </Shelf>
      )}
      {liked.length > 0 && (
        <Shelf title="Liked videos" count={library.liked.count} href="/playlist?list=LL">
          {liked.map((v, i) => (
            <SmallCard key={v.id} video={v} now={now} signedIn href={`/watch?v=${v.id}&list=LL&index=${i + 1}`} />
          ))}
        </Shelf>
      )}
      {uploads.length > 0 && (
        <Shelf title="Your videos" href="/studio/content">
          {uploads.map((v) => (
            <SmallCard key={v.id} video={v} now={now} signedIn />
          ))}
        </Shelf>
      )}
    </div>
  );
}

export default function YouPage() {
  return (
    <PageSuspense>
      <You />
    </PageSuspense>
  );
}
