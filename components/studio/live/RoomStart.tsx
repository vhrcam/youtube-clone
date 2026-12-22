"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { reuseStream } from "@/lib/actions/broadcast";
import type { RoomStream, StreamSettings } from "@/lib/streamTypes";
import StreamDialog, { blankStream } from "./StreamDialog";

export default function RoomStart({ source, recent, members, channelName }: { source: StreamSettings["source"]; recent: RoomStream[]; members: boolean; channelName: string }) {
  const router = useRouter();
  const asked = useRef(false);
  const reuse = recent.some((s) => s.settings.source === source);
  const close = useCallback(() => router.push("/studio"), [router]);
  useEffect(() => {
    if (!reuse || asked.current) return;
    asked.current = true;
    void reuseStream(source).then(() => router.refresh());
  }, [reuse, source, router]);
  return (
    <div className="px-4 pt-6 sm:px-8">
      <h1 className="text-[25px] font-medium">Live control room</h1>
      <div className="mt-6 h-[300px] rounded-lg border border-studio-border bg-studio-card" />
      {!reuse && <StreamDialog source={source} initial={blankStream(`${channelName} Live Stream`)} recent={recent} members={members} onClose={close} onDone={() => router.refresh()} />}
    </div>
  );
}
