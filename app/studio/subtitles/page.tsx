import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import ChannelLanguages from "@/components/studio/languages/ChannelLanguages";
import NoAccess from "@/components/studio/NoAccess";
import { viewer } from "@/lib/session";
import { languageVideos } from "@/lib/videoLanguages";

export const metadata: Metadata = { title: "Channel languages" };

async function Languages() {
  const studio = (await viewer())?.studio;
  if (!studio) return <NoAccess />;
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Channel languages</h1>
      <ChannelLanguages videos={await languageVideos(studio.channel.id)} />
    </div>
  );
}

export default function StudioLanguages() {
  return (
    <PageSuspense fallback={<h1 className="px-8 pt-6 text-[32px] leading-10 font-bold">Channel languages</h1>}>
      <Languages />
    </PageSuspense>
  );
}
