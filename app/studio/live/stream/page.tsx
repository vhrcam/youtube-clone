import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import RoomStart from "@/components/studio/live/RoomStart";
import StreamRoom from "@/components/studio/live/StreamRoom";
import NoChannel from "@/components/studio/NoChannel";
import { defaultKey, streamKeys } from "@/lib/broadcast";
import { connected, liveHealth } from "@/lib/ingest";
import { liveReady } from "@/lib/livehls";
import { currentStream, recentStreams, roomProps, roomStream } from "@/lib/liveroom";
import { RTMP_PORT, rtmpRunning } from "@/lib/rtmp";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Live control room" };

async function Room({ searchParams }: { searchParams: Promise<{ v?: string | string[] }> }) {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  const { v } = await searchParams;
  const channel = me.channel;
  const props = await roomProps(channel);
  const stream = typeof v === "string" ? await roomStream(channel.id, v) : await currentStream(channel.id, "encoder");
  if (v && (stream?.live === "ended" || stream?.settings.source !== "encoder")) redirect("/studio/live/stream");
  if (!stream) return <RoomStart source="encoder" recent={await recentStreams(channel.id)} members={props.members} channelName={channel.name} />;
  await defaultKey(channel.id);
  const [keys, ready] = await Promise.all([streamKeys(channel.id), liveReady(stream.id)]);
  return <StreamRoom key={`${stream.id}:${stream.live}`} {...props} stream={stream} keys={keys} port={rtmpRunning() ? RTMP_PORT : null} health={liveHealth(stream.id)} ready={connected(stream.id) && ready} />;
}

export default function StreamPage({ searchParams }: PageProps<"/studio/live/stream">) {
  return (
    <Suspense>
      <Room searchParams={searchParams} />
    </Suspense>
  );
}
