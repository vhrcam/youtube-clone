import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import VideoLanguages from "@/components/studio/languages/VideoLanguages";
import NoAccess from "@/components/studio/NoAccess";
import { viewer } from "@/lib/session";
import { languageVideos } from "@/lib/videoLanguages";

export const metadata: Metadata = { title: "Video languages" };

async function Languages({ params }: { params: PageProps<"/studio/video/[id]/translations">["params"] }) {
  const [{ id }, me] = await Promise.all([params, viewer()]);
  if (!me?.studio) return <NoAccess />;
  const [video] = await languageVideos(me.studio.channel.id, id);
  return video ? <VideoLanguages video={video} /> : <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
}

export default function VideoTranslations({ params }: PageProps<"/studio/video/[id]/translations">) {
  return (
    <PageSuspense fallback={<h1 className="px-8 pt-6 text-[32px] leading-10 font-bold">Languages</h1>}>
      <Languages params={params} />
    </PageSuspense>
  );
}
