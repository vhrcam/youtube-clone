import { cookies } from "next/headers";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import JoinButton from "@/components/channel/JoinButton";
import SubscribeButton from "@/components/channel/SubscribeButton";
import PlayerSlot from "@/components/player/PlayerSlot";
import Actions from "@/components/watch/Actions";
import ProductShelf from "@/components/shopping/ProductShelf";
import ClipPanel from "@/components/watch/ClipPanel";
import CollabOwner, { CollabSubscribe } from "@/components/watch/CollabOwner";
import Description from "@/components/watch/Description";
import { VerifiedIcon } from "@/components/watch/icons";
import InThisVideo from "@/components/watch/InThisVideo";
import LikeButtons from "@/components/watch/LikeButtons";
import MembersGate from "@/components/watch/MembersGate";
import MembersOnly from "@/components/video/MembersOnly";
import { premiereState } from "@/components/video/premiere";
import LiveChat, { ChatReplay, PremiereChat } from "@/components/watch/LiveChat";
import PlaylistPanel, { type PanelList } from "@/components/watch/PlaylistPanel";
import ProductsPanel from "@/components/watch/ProductsPanel";
import QueuePanel from "@/components/watch/QueuePanel";
import WatchComments from "@/components/watch/WatchComments";
import Related from "@/components/watch/Related";
import SideAd from "@/components/watch/SideAd";
import WatchLayout from "@/components/watch/WatchLayout";
import { feedAds } from "@/lib/ads";
import { getChannel } from "@/lib/channels";
import type { Clip } from "@/lib/clips";
import { parseChapters } from "@/lib/chapters";
import { chartList, isChart } from "@/lib/charts";
import { commentMode, takesComments } from "@/lib/comments";
import { creditLine } from "@/lib/credits";
import { cardsFor, endScreenFor } from "@/lib/endscreens";
import { nextUp, relatedVideos } from "@/lib/feed";
import { hypeState } from "@/lib/hype";
import { channelEmoji, channelLevels, joinState, membership } from "@/lib/memberships";
import { hasReminder } from "@/lib/premieres";
import { isMix, mixCard, mixVideos } from "@/lib/mixes";
import { getPlaylist, isSaved, playlistEntries } from "@/lib/playlists";
import { channelSupers } from "@/lib/purchases";
import { formatSubscribers } from "@/lib/format";
import { videoReaction } from "@/lib/reactions";
import { restrictedMode } from "@/lib/restricted";
import { viewer } from "@/lib/session";
import { subscription } from "@/lib/subscriptions";
import { quizzesFor } from "@/lib/quizzes";
import { videoProducts } from "@/lib/shopping";
import { requestTime } from "@/lib/time";
import { getVideo, type VideoCard } from "@/lib/videos";
import { hasChatReplay, mostReplayed, parseStart } from "@/lib/watch";

export function WatchSkeleton() {
  return (
    <WatchLayout
      wide={false}
      player={<div className="w-slot" />}
      info={
        <div className="mt-3 space-y-3">
          <div className="h-7 w-3/4 rounded bg-skeleton" />
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-skeleton" />
            <div className="h-5 w-40 rounded bg-skeleton" />
          </div>
        </div>
      }
      side={
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex gap-3">
              <div className="aspect-video w-[62.4%] shrink-0 rounded-lg bg-skeleton" />
              <div className="flex-1 space-y-2">
                <div className="h-4 rounded bg-skeleton" />
                <div className="h-4 w-2/3 rounded bg-skeleton" />
              </div>
            </div>
          ))}
        </div>
      }
      comments={null}
    />
  );
}

export function Unavailable({ wide, reason }: { wide: boolean; reason: string }) {
  return (
    <WatchLayout
      wide={wide}
      player={
        <div className="w-slot flex flex-col items-center justify-center gap-2 text-center text-white">
          <svg viewBox="0 0 24 24" className="size-16 fill-white/70" aria-hidden>
            <path d="M12 2a10 10 0 110 20 10 10 0 010-20Zm0 2a8 8 0 100 16 8 8 0 000-16Zm0 11a1.25 1.25 0 110 2.5 1.25 1.25 0 010-2.5ZM12 6a1 1 0 011 1v6a1 1 0 01-2 0V7a1 1 0 011-1Z" />
          </svg>
          <div className="text-xl leading-7 font-medium">Video unavailable</div>
          <div className="text-sm leading-5 text-white/70">{reason}</div>
        </div>
      }
      info={null}
      side={null}
      comments={null}
    />
  );
}

const ownButton = "flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium whitespace-nowrap hover:bg-chip-hover";

const panelItem = (v: VideoCard) => ({ id: v.id, title: v.title, channel: creditLine(v), thumbnail: v.thumbnail, duration: v.duration, live: v.live === "live" });

async function panelList(list: string, viewerId: string | null): Promise<PanelList | null> {
  if (isChart(list)) {
    const chart = await chartList(list, viewerId);
    return chart?.videos.length ? { id: list, title: chart.title, mix: false, owner: chart.owner, thumbnail: chart.videos[0].thumbnail, items: chart.videos.map(panelItem) } : null;
  }
  if (isMix(list)) {
    const mix = await mixVideos(list, viewerId);
    return mix?.items.length ? { id: list, title: mix.title, mix: true, owner: null, thumbnail: mix.items[0].thumbnail, items: mix.items.map(panelItem) } : null;
  }
  const playlist = await getPlaylist(list, viewerId);
  if (!playlist) return null;
  const items = await playlistEntries(playlist, viewerId);
  return items.length ? { id: list, title: playlist.title, mix: false, owner: playlist.owner.name, thumbnail: playlist.thumbnail, items: items.map(panelItem) } : null;
}

export default async function WatchView({ id, t, clip, list, index }: { id: string; t?: unknown; clip?: Clip; list?: string; index?: unknown }) {
  const [me, jar, restricted] = await Promise.all([viewer(), cookies(), restrictedMode()]);
  const wide = jar.get("wide")?.value === "1";
  const video = id ? await getVideo(id, me?.id) : null;
  if (!video) return <Unavailable wide={wide} reason="This video isn't available anymore" />;
  const liveNow = video.live === "live";
  const over = video.live === "ended" && video.status !== "ready";
  const recording = over && !video.replay;
  if (recording && video.status === "failed") return <Unavailable wide={wide} reason="This live stream recording is not available." />;
  if (video.status !== "ready" && !over && !video.waiting) return <Unavailable wide={wide} reason="This video is still processing. Try again later." />;
  if (video.ageRestricted && restricted) return <Unavailable wide={wide} reason="This video is unavailable with Restricted Mode enabled." />;

  const now = await requestTime();
  const stream = video.waiting || video.liveAt != null;
  const premiere = stream ? "upcoming" : premiereState(video, now);
  const premiered = video.premiereAt != null && !premiere;
  const kids = video.madeForKids;
  const [info, reaction, notify, saved, related, upNext, replayChat, products, reminder, panel, mix, endElements, cards, heat, hype, supers, join, emojiList, sideAds, quizzes] = await Promise.all([
    getChannel(video.channel.id),
    videoReaction(me?.id, video.id),
    subscription(me?.id, video.channel.id),
    me ? isSaved(me, video.id) : false,
    relatedVideos(video.id, me?.id ?? null),
    nextUp(video.id, me?.id ?? null),
    !kids && !video.locked && ((video.live === "ended" && !recording) || premiered) ? hasChatReplay(video.id) : false,
    kids ? [] : videoProducts(video.id),
    me && me.channel?.id !== video.channel.id ? hasReminder(me.id, video.id) : null,
    list ? panelList(list, me?.id ?? null) : null,
    list === `RD${video.id}` || video.isShort ? null : mixCard(`RD${video.id}`, me?.id ?? null),
    kids ? [] : endScreenFor(video.id, me?.id ?? null),
    kids ? [] : cardsFor(video.id, me?.id ?? null),
    video.isShort || liveNow || over || premiere ? null : mostReplayed(video.id, video.views),
    hypeState(video.id, me?.id ?? null),
    channelSupers(video.channel.id),
    kids || me?.channel?.id === video.channel.id ? null : joinState(video.channel.id, me?.id),
    channelEmoji(video.channel.id),
    video.locked ? [] : feedAds("watch", 1, video.id),
    video.locked || video.isShort || clip || liveNow ? [] : quizzesFor(video.id, me?.id ?? null),
  ]);
  const at = Number(index) - 1;
  const current = panel ? (panel.items[at]?.id === video.id ? at : panel.items.findIndex((v) => v.id === video.id)) : -1;
  const subscribers = info?.subscriberCount ?? 0;
  const chapters = parseChapters(video.description, video.duration);
  const position = video.progress != null ? video.progress * video.duration : 0;
  const start = clip ? clip.start : parseStart(t) || (position > 5 && position < video.duration - 20 ? position : 0);
  const clippable = !video.locked && !video.isShort && !kids && !liveNow && !over && !premiere && video.duration >= 5;
  const channel = video.channel;
  const own = me?.channel?.id === channel.id;
  const comments = commentMode(video.commentsMode, kids);
  const downloadable = !liveNow && !over && !premiere && !video.locked;
  const thanks =
    me && supers.thanks && downloadable && me.channel?.id !== channel.id && takesComments(comments)
      ? { channel: channel.name, me: { name: me.channel?.name ?? me.name, avatar: me.channel?.avatar ?? null }, hasChannel: Boolean(me.channel) }
      : null;
  const chatSupers = { chat: supers.chat, stickers: supers.stickers, channel: channel.name };
  const chatOpen = Boolean(join) && !video.locked && (liveNow || premiere != null);
  const levels = chatOpen ? await channelLevels(channel.id) : [];
  const mine = chatOpen && me ? await membership(me.id, channel.id) : null;
  const chatMembership = join
    ? {
        member: join.member,
        gift: me && levels[0] && (liveNow || premiere === "premiering") ? { price: levels[0].price, level: levels[0].name } : null,
        milestone: mine && mine.months >= 1 && !mine.giftedBy ? { months: mine.months } : null,
      }
    : undefined;
  const emojiSet = { channelId: channel.id, channel: { name: channel.name, avatar: channel.avatar }, list: emojiList, member: Boolean(join?.member) || own };
  const adBreaks = video.monetized && !video.isShort && !clip && !premiere && !video.locked ? video.adBreaks : undefined;
  const offline = me?.premium && downloadable && !(me.premiumPlan === "lite" && video.category === "Music") ? me.id : null;

  return (
    <WatchLayout
      wide={wide}
      player={
        video.locked ? (
          <MembersGate thumbnail={video.thumbnail} channel={{ name: channel.name, avatar: channel.avatar }} />
        ) : recording ? (
          <div className="w-slot grid place-items-center px-6 text-center text-lg leading-[26px] text-white">This live event has ended.</div>
        ) : (
          <PlayerSlot
            className="w-slot"
            video={{
              id: video.id,
              title: video.title,
              hls: video.hls,
              duration: video.duration,
              poster: video.thumbnail,
              channel: { name: creditLine(video), handle: channel.handle },
              storyboard: video.storyboard,
              captions: video.captions,
              audioLang: video.audioLang,
              chapters,
              heat,
              start,
              offline: offline ?? undefined,
              premium: me && video.height === 1080 && !video.isShort && downloadable ? (me.premium ? "on" : "upsell") : undefined,
              jump: Boolean(me?.premium) && !video.isShort && downloadable && video.category !== "Music",
              paidPromotion: video.paidPromotion,
              embeddable: video.embeddable,
              kids,
              adBreaks: offline ? undefined : adBreaks,
              live: liveNow || undefined,
              dvr: video.dvr,
              latency: video.latency,
              watching: video.watching,
              products: products.length,
              quick: { reaction, likes: video.showLikes ? video.likes : 0, showLikes: video.showLikes, comments: !kids && !liveNow && !stream && !over, chat: !kids && Boolean(stream || premiere || liveNow || recording || replayChat), signedIn: Boolean(me) },
              premiere: stream ? { at: video.liveAt ?? null, reminder, stream } : premiere ? { at: video.premiereAt!, reminder } : undefined,
              quizzes: quizzes.length ? quizzes : undefined,
              watermark: video.watermark && !kids
                ? {
                    src: video.watermark.src,
                    from: video.watermark.mode === "entire" ? 0 : video.watermark.mode === "custom" ? video.watermark.start : Math.max(0, video.duration - 15),
                    channel: { id: channel.id, name: channel.name },
                    notify,
                    signedIn: Boolean(me),
                    own,
                  }
                : undefined,
              endscreen:
                endElements.length || cards.length
                  ? { elements: endElements, cards, notify, signedIn: Boolean(me), own }
                  : undefined,
              next: liveNow || !upNext ? null : {
                id: upNext.id,
                title: upNext.title,
                channel: creditLine(upNext),
                thumbnail: upNext.thumbnail,
                views: upNext.views,
                duration: upNext.duration,
              },
            }}
          />
        )
      }
      chat={
        video.locked || kids ? undefined : stream ? (
          <LiveChat key={video.id} videoId={video.id} owner={channel} ended={false} me={{ signedIn: Boolean(me), channel: me?.channel ?? null }} supers={chatSupers} emojiSet={emojiSet} membership={chatMembership} />
        ) : premiere ? (
          <PremiereChat
            key={video.id}
            videoId={video.id}
            owner={channel}
            at={video.premiereAt!}
            duration={video.duration}
            now={now}
            me={{ signedIn: Boolean(me), channel: me?.channel ?? null }}
            supers={chatSupers}
            emojiSet={emojiSet}
            membership={chatMembership}
          />
        ) : liveNow || recording ? (
          <LiveChat key={video.id} videoId={video.id} owner={channel} ended={recording} me={{ signedIn: Boolean(me), channel: me?.channel ?? null }} supers={chatSupers} emojiSet={emojiSet} membership={chatMembership} />
        ) : replayChat ? (
          <ChatReplay key={video.id} videoId={video.id} owner={channel} emojiSet={emojiSet} />
        ) : undefined
      }
      panel={
        <>
          {clippable && (
            <ClipPanel
              key={clip?.id ?? video.id}
              video={{ id: video.id, duration: video.duration, storyboard: video.storyboard }}
              clip={clip ? { id: clip.id, title: clip.title, start: clip.start, end: clip.end, views: clip.views, createdAt: clip.createdAt, author: clip.author } : null}
              hasChannel={Boolean(me?.channel)}
              now={now}
            />
          )}
          {products.length > 0 && <ProductsPanel key={`products-${video.id}`} videoId={video.id} products={products} />}
          {(video.captions.length > 0 || chapters.length > 0) && !video.locked && (
            <InThisVideo key={`in-${video.id}`} video={{ id: video.id, duration: video.duration, storyboard: video.storyboard }} tracks={video.captions} chapters={chapters} />
          )}
        </>
      }
      info={
        <div className="@container">
          <h1 className="mt-3 text-xl leading-7 font-bold break-words">{video.title}</h1>
          {video.membersOnly && <MembersOnly className="mt-1" />}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 items-center @max-[480px]:w-full @max-[480px]:flex-wrap @max-[480px]:gap-y-3">
              <div className="flex min-w-0 items-center @max-[480px]:grow @max-[480px]:basis-[180px]">
                {video.collaborators ? (
                  <CollabOwner video={{ id: video.id, channel: video.channel, collaborators: video.collaborators }} />
                ) : (
                  <>
                    <Link href={`/@${channel.handle}`} className="shrink-0">
                      <Avatar src={channel.avatar} name={channel.name} size={40} />
                    </Link>
                    <div className="mr-6 ml-3 min-w-0">
                      <Link href={`/@${channel.handle}`} className="flex items-center gap-1 text-base leading-[22px] font-medium">
                        <span className="truncate">{channel.name}</span>
                        {channel.verified && <VerifiedIcon className="size-3.5 shrink-0 text-muted" />}
                      </Link>
                      <div className="truncate text-xs leading-[18px] text-muted">{formatSubscribers(subscribers)}</div>
                    </div>
                  </>
                )}
              </div>
              <div className="flex shrink-0 items-center">
                {join && (
                  <div className="mr-2">
                    <JoinButton channel={{ id: channel.id, name: channel.name }} signedIn={Boolean(me)} member={join.member} size="lg" />
                  </div>
                )}
                {own ? (
                  <div className="flex gap-2">
                    <Link href={`/studio/video/${video.id}/analytics`} className={ownButton}>
                      Analytics
                    </Link>
                    <Link href={`/studio/video/${video.id}/edit`} className={ownButton}>
                      Edit video
                    </Link>
                    {video.visibility !== "private" && !video.membersOnly && video.duration >= 10 && !liveNow && !stream && (
                      <Link href={`/studio/content?tab=promotions&promote=${video.id}`} className={ownButton}>
                        Promote
                      </Link>
                    )}
                  </div>
                ) : video.collaborators ? (
                  <CollabSubscribe key={video.id} videoId={video.id} channelId={channel.id} initial={notify} />
                ) : (
                  <SubscribeButton key={channel.id} channel={{ id: channel.id, name: channel.name }} initial={notify} signedIn={Boolean(me)} size="lg" />
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LikeButtons videoId={video.id} likes={video.showLikes ? video.likes : 0} showLikes={video.showLikes} initial={reaction} signedIn={Boolean(me)} />
              <Actions
                videoId={video.id}
                kids={kids}
                saved={saved}
                signedIn={Boolean(me)}
                transcript={video.captions.length > 0}
                clip={Boolean(me) && clippable}
                channel={channel.name}
                hype={hype}
                thanks={thanks}
                download={
                  downloadable
                    ? {
                        user: offline,
                        video: {
                          id: video.id,
                          title: video.title,
                          duration: video.duration,
                          views: video.views,
                          publishedAt: video.publishedAt,
                          thumbnail: video.thumbnail,
                          channel: { id: channel.id, name: channel.name, handle: channel.handle, avatar: channel.avatar, verified: channel.verified },
                          collaborators: video.collaborators,
                        },
                      }
                    : null
                }
              />
            </div>
          </div>
          <Description
            kids={kids}
            views={video.views}
            likes={video.showLikes ? video.likes : null}
            publishedAt={video.publishedAt}
            now={now}
            text={video.description}
            tags={video.tags}
            location={video.location}
            chapters={chapters}
            storyboard={video.storyboard}
            transcript={video.captions.length > 0}
            channel={{ handle: channel.handle, name: channel.name, avatar: channel.avatar, subscribers }}
            live={video.live ? { state: video.live, videoId: video.id, startedAt: video.liveStartedAt ?? video.publishedAt, watching: video.watching ?? 0 } : undefined}
            premiere={
              stream
                ? { videoId: video.id, at: video.liveAt ?? null, duration: 0, watching: video.watching ?? 0, stream }
                : video.premiereAt != null
                  ? { videoId: video.id, at: video.premiereAt, duration: video.duration, watching: video.watching ?? 0 }
                  : undefined
            }
            hype={hype ? { videoId: video.id, state: hype } : null}
            music={video.music}
            made={video.altered ? "ai" : video.audioTracks.some((t) => t.auto) ? "dubbed" : null}
          />
          <ProductShelf products={products} />
        </div>
      }
      side={
        <>
          {panel && <PlaylistPanel key={panel.id} list={panel} videoId={video.id} index={current} signedIn={Boolean(me)} />}
          <QueuePanel />
          <SideAd key={`ad-${video.id}`} videoId={video.id} ad={sideAds[0] ?? null} waits={Boolean(adBreaks) && !offline} />
          <Related key={video.id} videoId={video.id} channelName={channel.name} initial={related} now={now} signedIn={Boolean(me)} mix={mix} />
        </>
      }
      comments={
        video.locked ? null : (
          <WatchComments
            key={video.id}
            videoId={video.id}
            count={video.commentCount}
            mode={comments}
            owner={channel}
            me={{ signedIn: Boolean(me), name: me?.name ?? null, channel: me?.channel ?? null }}
            restricted={restricted}
            emoji={emojiSet}
            sort={video.commentsSort}
          />
        )
      }
    />
  );
}
