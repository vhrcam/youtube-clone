import type { Metadata } from "next";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { Suspense } from "react";
import { ReadOnly } from "@/components/studio/Access";
import EditVideo from "@/components/studio/EditVideo";
import NoAccess from "@/components/studio/NoAccess";
import VideoExtras from "@/components/studio/VideoExtras";
import VideoProducts from "@/components/studio/VideoProducts";
import { abReport, cantTest } from "@/lib/abStudio";
import { access } from "@/lib/access";
import { adState } from "@/lib/adTypes";
import { videoElements } from "@/lib/endscreens";
import { noticesFor } from "@/lib/notices";
import { channelProducts, videoProducts } from "@/lib/shopping";
import { studioVideo, videoDetails, videoLevels } from "@/lib/studio";
import { videoDir } from "@/lib/media";
import { thumbnailUrl } from "@/lib/videos";

export const metadata: Metadata = { title: "Video details" };

async function Editor({ params }: { params: PageProps<"/studio/video/[id]/edit">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  if (!me) return <NoAccess />;
  const v = await studioVideo(id, "view");
  if (!v) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  const partner = v.partner === "partner";
  const stream = `/stream/${id}/master.m3u8${v.edited_at == null ? "" : `?v=${Number(v.edited_at).toString(36)}`}`;
  const files = await readdir(path.join(videoDir(id), "thumbs")).catch(() => [] as string[]);
  const [elements, levels] = await Promise.all([videoElements(id), videoLevels(v.channel_id as string)]);
  const thumbs = ["auto1", "auto2", "auto3"].filter((t) => files.includes(`${t}.jpg`)).map((key) => ({ key, url: `/api/upload/${id}/thumb/${key}?v=${v.updated_at}` }));
  return (
    <ReadOnly>
      <EditVideo
        video={{
          id,
          title: v.title as string,
          thumbnail: thumbnailUrl(id, v.updated_at),
          duration: Number(v.duration),
          views: Number(v.views),
          createdAt: Number(v.created_at),
          publishedAt: v.published_at == null ? null : Number(v.published_at),
          scheduledAt: v.scheduled_at == null ? null : Number(v.scheduled_at),
          live: v.live as string | null,
          status: v.status as string,
          visibility: v.visibility as string,
        }}
        initial={videoDetails(v)}
        thumbnails={thumbs}
        customThumb={files.includes("custom.jpg") ? `/api/upload/${id}/thumb/custom?v=${v.updated_at}` : null}
        vertical={Number(v.height) > Number(v.width)}
        fileName={(v.file_name as string) ?? ""}
        qualities={JSON.parse(v.qualities as string)}
        stream={stream}
        notices={noticesFor(
          {
            id,
            copyright: v.copyright as "scheduled" | "removed" | null,
            ageRestricted: Boolean(v.age_restricted),
            madeForKids: Boolean(v.made_for_kids),
            ads: adState(Boolean(v.ads_on), v.ad_rating ? (JSON.parse(v.ad_rating as string) as string[]) : null, Boolean(v.age_restricted)),
          },
          partner,
        )}
        levels={levels}
        test={await abReport(id)}
        canTest={!cantTest(v)}
        extras={
          v.is_short ? null : (
            <VideoExtras videoId={id} duration={Number(v.duration)} hls={stream} {...elements} />
          )
        }
        shopping={
          partner ? <VideoProducts videoId={id} products={await channelProducts(v.channel_id as string)} tagged={(await videoProducts(id)).map((p) => p.id)} /> : null
        }
      />
    </ReadOnly>
  );
}

export default function EditVideoPage({ params }: PageProps<"/studio/video/[id]/edit">) {
  return (
    <Suspense>
      <Editor params={params} />
    </Suspense>
  );
}
