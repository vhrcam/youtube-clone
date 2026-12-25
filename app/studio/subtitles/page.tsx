import type { Metadata } from "next";
import { Suspense } from "react";
import NoAccess from "@/components/studio/NoAccess";
import SubtitleRow from "@/components/studio/SubtitleRow";
import { formatDate } from "@/lib/format";
import { viewer } from "@/lib/session";
import { subtitleVideos } from "@/lib/studio";

export const metadata: Metadata = { title: "Channel subtitles" };

async function Subtitles() {
  const studio = (await viewer())?.studio;
  if (!studio) return <NoAccess />;
  const videos = await subtitleVideos(studio.channel.id);
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Channel subtitles</h1>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        <span className="flex h-12 items-center border-b-[3px] border-[#cc0000] px-6 text-[15px] font-medium">All</span>
        <span className="flex h-12 shrink-0 items-center px-6 text-[15px] text-muted/60">Drafts</span>
        <span className="flex h-12 shrink-0 items-center px-6 text-[15px] text-muted/60">Published</span>
      </div>
      {videos.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="h-12 border-b border-studio-border text-xs text-muted">
                <th className="pl-4 font-medium">Video</th>
                <th className="w-72 font-medium">Languages</th>
                <th className="w-32 font-medium">Modified on</th>
                <th className="w-72" />
              </tr>
            </thead>
            <tbody>
              {videos.map((v) => (
                <SubtitleRow key={v.id} video={{ ...v, tracks: v.tracks.map((t) => ({ ...t, modified: formatDate(t.createdAt) })) }} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-20 text-center text-[15px] text-muted">Upload a video to add subtitles</p>
      )}
    </div>
  );
}

export default function StudioSubtitles() {
  return (
    <Suspense>
      <Subtitles />
    </Suspense>
  );
}
