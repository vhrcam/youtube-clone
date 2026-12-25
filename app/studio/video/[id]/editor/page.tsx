import type { Metadata } from "next";
import { Suspense } from "react";
import NoAccess from "@/components/studio/NoAccess";
import VideoEditor from "@/components/studio/VideoEditor";
import VideoExtras from "@/components/studio/VideoExtras";
import { access } from "@/lib/access";
import { audioLibrary } from "@/lib/audio";
import { editState } from "@/lib/editor";
import { cardsFor, getCards, getEndScreen } from "@/lib/endscreens";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Video editor" };

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, access("edit")]);
  if (!me) return <NoAccess />;
  const video = await getVideo(id, me.id);
  if (video?.channel.id !== me.channel.id) return <p className="px-8 pt-10 text-[15px]">This video isn&apos;t available.</p>;
  const blocked =
    video.status !== "ready"
      ? "You can edit this video once it's done processing."
      : video.live === "live"
        ? "You can edit this stream after it ends."
        : null;
  const [endScreen, cards, shownCards] = await Promise.all([getEndScreen(id), getCards(id), cardsFor(id, null)]);
  const titles = Object.fromEntries(shownCards.map((c) => [c.target, c.video?.title ?? c.playlist?.title ?? c.channel?.name ?? ""]));
  return (
    <VideoEditor
      key={video.hls}
      video={{ id, duration: video.duration, hls: video.hls, storyboard: video.storyboard, blocked }}
      initial={await editState(id)}
      tracks={(await audioLibrary(me.id)).map(({ id, kind, title, artist, genre, duration, attribution, url }) => ({ id, kind, title, artist, genre, duration, attribution, url }))}
    >
      {!blocked && <VideoExtras videoId={id} duration={video.duration} hls={video.hls} endScreen={endScreen} cards={cards} titles={titles} />}
    </VideoEditor>
  );
}

export default function VideoEditorPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<h1 className="px-8 pt-6 text-[32px] leading-10 font-bold">Video editor</h1>}>
      <Editor params={params} />
    </Suspense>
  );
}
