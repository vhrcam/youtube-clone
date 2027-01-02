import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import VideoEditor from "@/components/studio/editor/VideoEditor";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { contentClaims } from "@/lib/claims";
import { editState } from "@/lib/editor";
import { editorData } from "@/lib/editorData";
import { studioVideo } from "@/lib/studio";

export const metadata: Metadata = { title: "Video editor" };

const FIXES = { trim: "trim", replace: "audio", erase: "mute" } as const;

async function Editor({ params, searchParams }: PageProps<"/studio/video/[id]/editor">) {
  const [{ id }, query, me] = await Promise.all([params, searchParams, access("edit")]);
  if (!me) return <NoAccess />;
  const video = await studioVideo(id);
  if (!video) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  if (video.status !== "ready")
    return (
      <div className="px-8 pt-6">
        <h1 className="text-[32px] leading-10 font-bold">Video editor</h1>
        <p className="mt-6 text-base">{video.live ? "You can edit this stream after it ends." : "You can edit this video once it's done processing."}</p>
      </div>
    );
  const [data, state, claims] = await Promise.all([editorData(video), editState(id), query.claim ? contentClaims(id) : []]);
  const claim = state.status === "processing" ? undefined : claims.find((c) => c.id === query.claim);
  const tool = FIXES[query.fix as keyof typeof FIXES];
  return <VideoEditor key={data.video.hls} data={data} initial={state} fix={claim && tool && { tool, range: [claim.start, claim.end], title: claim.title }} />;
}

export default function VideoEditorPage(props: PageProps<"/studio/video/[id]/editor">) {
  return (
    <PageSuspense fallback={<h1 className="px-6 pt-3 text-[32px] leading-10 font-bold">Video editor</h1>}>
      <Editor {...props} />
    </PageSuspense>
  );
}
