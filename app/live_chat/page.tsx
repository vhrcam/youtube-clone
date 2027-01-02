import type { Metadata } from "next";
import CreateChannelHost from "@/components/channel/CreateChannel";
import JoinDialogHost from "@/components/channel/JoinDialog";
import PageSuspense from "@/components/PageSuspense";
import CheckoutHost from "@/components/purchase/Checkout";
import ReportDialog from "@/components/shell/ReportDialog";
import { Toaster } from "@/components/Toast";
import LiveChat from "@/components/watch/LiveChat";
import { chatOpen, liveVideo } from "@/lib/livestream";
import { channelEmoji, channelLevels, joinState, membership } from "@/lib/memberships";
import { channelSupers } from "@/lib/purchases";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Live chat" };

const Closed = () => <p className="grid h-screen place-items-center px-6 text-center text-sm text-muted">Chat is disabled for this live stream.</p>;

async function Chat({ searchParams }: Pick<PageProps<"/live_chat">, "searchParams">) {
  const [{ v }, me] = await Promise.all([searchParams, viewer()]);
  const id = typeof v === "string" ? v : "";
  const [video, stream, now] = await Promise.all([getVideo(id, me?.id), liveVideo(id), requestTime()]);
  if (!video || !stream || video.locked || !chatOpen(stream, now)) return <Closed />;

  const { channel } = video;
  const own = me?.channel?.id === channel.id;
  const [supers, join, emoji, levels, mine] = await Promise.all([
    channelSupers(channel.id),
    own ? null : joinState(channel.id, me?.id),
    channelEmoji(channel.id),
    channelLevels(channel.id),
    membership(me?.id, channel.id),
  ]);

  return (
    <>
      <div className="h-screen">
        <LiveChat
          popout
          videoId={video.id}
          owner={channel}
          ended={false}
          me={{ signedIn: Boolean(me), channel: me?.channel ?? null }}
          supers={{ chat: supers.chat, stickers: supers.stickers, channel: channel.name }}
          emojiSet={{ channelId: channel.id, channel, list: emoji, member: Boolean(join?.member) || own }}
          membership={
            join
              ? {
                  member: join.member,
                  gift: me && levels[0] && video.live === "live" ? { price: levels[0].price, level: levels[0].name } : null,
                  milestone: mine && mine.months >= 1 && !mine.giftedBy ? { months: mine.months } : null,
                }
              : undefined
          }
        />
      </div>
      <CreateChannelHost />
      <JoinDialogHost />
      <ReportDialog signedIn={Boolean(me)} />
      <CheckoutHost email={me?.email ?? null} />
    </>
  );
}

export default function LiveChatPage({ searchParams }: PageProps<"/live_chat">) {
  return (
    <>
      <PageSuspense>
        <Chat searchParams={searchParams} />
      </PageSuspense>
      <Toaster />
    </>
  );
}
