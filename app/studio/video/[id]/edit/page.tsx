import type { Metadata } from "next";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { Suspense } from "react";
import EditVideo from "@/components/studio/EditVideo";
import VideoProducts from "@/components/studio/VideoProducts";
import { run } from "@/lib/db";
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
        scheduledAt: v.scheduled_at == null ? null : Number(v.scheduled_at),
      }}
      thumbnails={thumbs}
      customThumb={files.includes("custom.jpg") ? `/api/upload/${id}/thumb/custom?v=${v.updated_at}` : null}
      vertical={Number(v.height) > Number(v.width)}
      fileName={(v.file_name as string) ?? ""}
      qualities={JSON.parse(v.qualities as string)}
      preview={thumbnailUrl(id, v.updated_at)}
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
