import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import VideoEditor from "@/components/studio/editor/VideoEditor";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { editState } from "@/lib/editor";
import { editorData } from "@/lib/editorData";
import { studioVideo } from "@/lib/studio";

export const metadata: Metadata = { title: "Video editor" };

async function Editor({ params }: { params: PageProps<"/studio/video/[id]/editor">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("edit")]);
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
  const [data, state] = await Promise.all([editorData(video), editState(id)]);
  return <VideoEditor key={data.video.hls} data={data} initial={state} />;
}

export default function VideoEditorPage({ params }: PageProps<"/studio/video/[id]/editor">) {
  return (
    <PageSuspense fallback={<h1 className="px-6 pt-3 text-[32px] leading-10 font-bold">Video editor</h1>}>
      <Editor params={params} />
    </PageSuspense>
  );
}
