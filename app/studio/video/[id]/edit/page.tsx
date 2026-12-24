import type { Metadata } from "next";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { Suspense } from "react";
import EditVideo from "@/components/studio/EditVideo";
import VideoExtras from "@/components/studio/VideoExtras";
import VideoProducts from "@/components/studio/VideoProducts";
import { abReport, cantTest } from "@/lib/abStudio";
import { run } from "@/lib/db";
import { cardsFor, getCards, getEndScreen } from "@/lib/endscreens";
import { channelLevels, membershipsOpen } from "@/lib/memberships";
import { viewer } from "@/lib/session";
import { channelProducts, videoProducts } from "@/lib/shopping";
import { ownedVideo } from "@/lib/studio";
import { videoDir } from "@/lib/media";
import { thumbnailUrl } from "@/lib/videos";

export const metadata: Metadata = { title: "Video details" };

async function Editor({ params }: { params: PageProps<"/studio/video/[id]/edit">["params"] }) {
  const { id } = await params;
  const me = await viewer();
  const v = me && (await ownedVideo(id, me.id));
  if (!v) return <p className="px-8 pt-10 text-[15px]">This video isn&apos;t available.</p>;
  const { rows } = await run("select partner from channels where id = ?", [v.channel_id]);
  const partner = rows[0]?.partner === "partner";
  const files = await readdir(path.join(videoDir(id), "thumbs")).catch(() => [] as string[]);
  const [endScreen, cards, shownCards, open] = await Promise.all([getEndScreen(id), getCards(id), cardsFor(id, me.id), membershipsOpen(v.channel_id as string)]);
  const levels = open ? (await channelLevels(v.channel_id as string)).map((l) => ({ id: l.id, name: l.name })) : null;
  const titles = Object.fromEntries(shownCards.map((c) => [c.target, c.video?.title ?? c.playlist?.title ?? c.channel?.name ?? ""]));
  const thumbs = ["auto1", "auto2", "auto3"].filter((t) => files.includes(`${t}.jpg`)).map((key) => ({ key, url: `/api/upload/${id}/thumb/${key}?v=${v.updated_at}` }));
  return (
    <EditVideo
      id={id}
      initial={{
        title: v.title as string,
        description: v.description as string,
        tags: JSON.parse(v.tags as string),
        category: v.category as string,
        madeForKids: Boolean(v.made_for_kids),
        ageRestricted: Boolean(v.age_restricted),
        comments: v.comments as "on",
        license: v.license as "youtube",
        thumb: v.thumb as string,
        visibility: v.visibility as "public",
        memberLevel: v.member_levels ? (JSON.parse(v.member_levels as string) as string[])[0] : null,
        paidPromotion: Boolean(v.paid_promotion),
        altered: Boolean(v.altered),
        embeddable: v.embeddable == null ? true : Boolean(v.embeddable),
        notifySubscribers: v.notify_subscribers == null ? true : Boolean(v.notify_subscribers),
        commentsSort: v.comments_sort === "newest" ? "newest" : "top",
        showLikes: v.show_likes == null ? true : Boolean(v.show_likes),
        scheduledAt: v.scheduled_at == null ? null : Number(v.scheduled_at),
      }}
      thumbnails={thumbs}
      customThumb={files.includes("custom.jpg") ? `/api/upload/${id}/thumb/custom?v=${v.updated_at}` : null}
      vertical={Number(v.height) > Number(v.width)}
      fileName={(v.file_name as string) ?? ""}
      qualities={JSON.parse(v.qualities as string)}
      preview={thumbnailUrl(id, v.updated_at)}
      levels={levels}
      test={await abReport(id)}
      canTest={!cantTest(v)}
      extras={
        v.is_short ? null : (
          <VideoExtras videoId={id} duration={Number(v.duration)} hls={`/stream/${id}/master.m3u8`} endScreen={endScreen} cards={cards} titles={titles} />
        )
      }
      shopping={
        partner ? <VideoProducts videoId={id} products={await channelProducts(v.channel_id as string)} tagged={(await videoProducts(id)).map((p) => p.id)} /> : null
      }
    />
  );
}

export default function EditVideoPage({ params }: PageProps<"/studio/video/[id]/edit">) {
  return (
    <Suspense>
      <Editor params={params} />
    </Suspense>
  );
}
