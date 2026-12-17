import type { Metadata } from "next";
import { Suspense } from "react";
import AudioLibrary from "@/components/studio/AudioLibrary";
import NoChannel from "@/components/studio/NoChannel";
import { audioLibrary } from "@/lib/audio";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Audio library" };

async function Library() {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  const tracks = await audioLibrary(me.id);
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Audio library</h1>
      <AudioLibrary tracks={tracks} />
    </div>
  );
}

export default function StudioAudioLibrary() {
  return (
    <Suspense>
      <Library />
    </Suspense>
  );
}
