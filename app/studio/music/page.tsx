import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import AudioLibrary from "@/components/studio/AudioLibrary";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { audioLibrary } from "@/lib/audio";

export const metadata: Metadata = { title: "Audio library" };

async function Library() {
  const me = await access("view");
  if (!me) return <NoAccess />;
  const tracks = await audioLibrary(me.id);
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Audio library</h1>
      <AudioLibrary tracks={tracks} />
    </div>
  );
}

export default function StudioAudioLibrary() {
  return (
    <PageSuspense>
      <Library />
    </PageSuspense>
  );
}
