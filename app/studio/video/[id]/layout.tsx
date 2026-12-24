import { Suspense } from "react";
import VideoNav from "@/components/studio/VideoNav";
import { analyticsVideo } from "@/lib/collabs";
import { viewer } from "@/lib/session";
import { ownedVideo } from "@/lib/studio";
import { thumbnailUrl } from "@/lib/videos";

async function Nav({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, viewer()]);
  const own = me && (await ownedVideo(id, me.id));
  const v = own || (me?.channel && (await analyticsVideo(id, me.channel.id)));
  if (!v) return null;
  return <VideoNav shared={!own} video={{ id, title: v.title as string, thumbnail: thumbnailUrl(id, v.updated_at, "hq720") }} partner={v.partner === "partner"} />;
}

export default function StudioVideoLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Suspense>
        <Nav params={params} />
      </Suspense>
      {children}
    </>
  );
}
