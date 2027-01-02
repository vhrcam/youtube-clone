import type { Metadata } from "next";
import ClipCard from "@/components/clips/ClipCard";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { channelClips } from "@/lib/clips";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Your clips" };

function Skeleton() {
  return (
    <div className="px-6">
      <div className="mt-6 mb-6 h-[50px] w-56 rounded bg-skeleton" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="aspect-video rounded-xl bg-skeleton" />
        ))}
      </div>
    </div>
  );
}

async function Clips() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="clip" title="Keep your favorite moments" text="Clips you make aren't viewable when signed out." next="/feed/clips" />;
  const [clips, now] = await Promise.all([me.channel ? channelClips(me.channel.id, me.id) : [], requestTime()]);
  return (
    <div className="px-6 pb-10">
      <h1 className="pt-6 pb-6 text-4xl leading-[50px] font-bold">Your clips</h1>
      {clips.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-x-4 gap-y-10">
          {clips.map((clip) => (
            <ClipCard key={clip.id} clip={clip} now={now} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center pt-20 text-center">
          <Icon name="clip" size={96} className="text-muted" />
          <p className="mt-6 text-2xl leading-8">Clips you create will show up here</p>
          <p className="mt-3 text-sm text-muted">To make one, select Clip under a video, choose a part between 5 and 60 seconds long and share it.</p>
        </div>
      )}
    </div>
  );
}

export default function ClipsPage() {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <Clips />
    </PageSuspense>
  );
}
