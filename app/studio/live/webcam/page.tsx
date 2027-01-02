import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageSuspense from "@/components/PageSuspense";
import RoomStart from "@/components/studio/live/RoomStart";
import WebcamRoom from "@/components/studio/live/WebcamRoom";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { liveHealth } from "@/lib/ingest";
import { currentStream, recentStreams, roomProps, roomStream } from "@/lib/liveroom";

export const metadata: Metadata = { title: "Live control room" };

async function Room({ searchParams }: { searchParams: Promise<{ v?: string | string[] }> }) {
  const me = await access("edit");
  if (!me) return <NoAccess />;
  const { v } = await searchParams;
  const channel = me.channel;
  const props = await roomProps(channel);
  const stream = typeof v === "string" ? await roomStream(channel.id, v) : await currentStream(channel.id, "webcam");
  if (v && (stream?.live === "ended" || stream?.settings.source !== "webcam")) redirect("/studio/live/webcam");
  if (!stream) return <RoomStart source="webcam" recent={await recentStreams(channel.id)} members={props.members} channelName={channel.name} />;
  return <WebcamRoom key={`${stream.id}:${stream.live}`} {...props} stream={stream} health={liveHealth(stream.id)} />;
}

export default function WebcamPage({ searchParams }: PageProps<"/studio/live/webcam">) {
  return (
    <PageSuspense>
      <Room searchParams={searchParams} />
    </PageSuspense>
  );
}
