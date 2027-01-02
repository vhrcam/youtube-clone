import PageSuspense from "@/components/PageSuspense";
import VideoNav from "@/components/studio/VideoNav";
import { access } from "@/lib/access";
import { analyticsVideo } from "@/lib/collabs";
import { videoEarns } from "@/lib/partnerTypes";
import { studioVideo } from "@/lib/studio";
import { thumbnailUrl } from "@/lib/videos";

async function Nav({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  const own = await studioVideo(id, me ? "view" : "subtitles");
  const v = own ?? (me && (await analyticsVideo(id, me.channel.id)));
  if (!v) return null;
  return <VideoNav shared={!own} video={{ id, title: v.title as string, thumbnail: thumbnailUrl(id, v.updated_at, "hq720"), duration: v.duration as number }} partner={videoEarns(v)} />;
}

export default function StudioVideoLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <PageSuspense>
        <Nav params={params} />
      </PageSuspense>
      {children}
    </>
  );
}
