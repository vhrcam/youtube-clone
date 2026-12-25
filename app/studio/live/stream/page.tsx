import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import RoomStart from "@/components/studio/live/RoomStart";
import StreamRoom from "@/components/studio/live/StreamRoom";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { defaultKey, streamKeys } from "@/lib/broadcast";
import { connected, liveHealth } from "@/lib/ingest";
import { liveReady } from "@/lib/livehls";
import { currentStream, recentStreams, roomProps, roomStream } from "@/lib/liveroom";
import { can } from "@/lib/roles";
import { RTMP_PORT, rtmpRunning } from "@/lib/rtmp";

export const metadata: Metadata = { title: "Live control room" };

async function Room({ searchParams }: { searchParams: Promise<{ v?: string | string[] }> }) {
  const me = await access("view");
  if (!me) return <NoAccess />;
  const { v } = await searchParams;
  const channel = me.channel;
  const props = await roomProps(channel);
  const stream = typeof v === "string" ? await roomStream(channel.id, v) : await currentStream(channel.id, "encoder");
  if (v && (stream?.live === "ended" || stream?.settings.source !== "encoder")) redirect("/studio/live/stream");
  const canEdit = can(me.role, "edit");
  if (!stream && !canEdit) {
    return (
      <div className="px-4 pt-6 sm:px-8">
        <h1 className="text-[25px] font-medium">Live control room</h1>
        <p className="mt-6 rounded-lg border border-studio-border bg-studio-card px-6 py-16 text-center text-[15px]">There isn&apos;t a stream right now.</p>
      </div>
    );
  }
  if (!stream) return <RoomStart source="encoder" recent={await recentStreams(channel.id)} members={props.members} channelName={channel.name} />;
  if (canEdit) await defaultKey(channel.id);
  const [keys, ready] = await Promise.all([canEdit ? streamKeys(channel.id) : [], liveReady(stream.id)]);
  return <StreamRoom key={`${stream.id}:${stream.live}`} {...props} stream={stream} keys={keys} port={rtmpRunning() ? RTMP_PORT : null} health={liveHealth(stream.id)} ready={connected(stream.id) && ready} />;
}

export default function StreamPage({ searchParams }: PageProps<"/studio/live/stream">) {
  return (
    <Suspense>
      <Room searchParams={searchParams} />
    </Suspense>
  );
}
