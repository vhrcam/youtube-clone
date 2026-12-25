"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { endStreamNow, openStream, startStreamNow } from "@/lib/actions/broadcast";
import type { Health, StreamKey } from "@/lib/streamTypes";
import { useCan } from "../Access";
import EncoderSettings from "./EncoderSettings";
import EndButton from "./EndButton";
import LiveRoom, { type RoomProps } from "./LiveRoom";
import StreamHealth, { HealthChip } from "./StreamHealth";
import { useLivePreview } from "./useLivePreview";
import { useRoom } from "./useRoom";

export default function StreamRoom({ keys, port, health: initial, ready: initialReady, now: start, ...props }: RoomProps & { keys: StreamKey[]; port: number | null; health: Health; ready: boolean }) {
  const { stream } = props;
  const canEdit = useCan("edit");
  const { phase, startedAt, settings, health, notes, connected, now, onEvent, change, onEdited, onFinished } = useRoom(stream, start, initial);
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(initialReady);
  const [muted, setMuted] = useState(true);
  const [starting, setStarting] = useState(false);
  useLivePreview(video, stream.id, ready && phase !== "ended");

  useEffect(() => {
    if (canEdit) void openStream(stream.id);
  }, [canEdit, stream.id]);

  const go = async () => {
    setStarting(true);
    const result = await startStreamNow(stream.id);
    if ("error" in result) toast(result.error);
    setStarting(false);
  };

  return (
    <LiveRoom
      {...props}
      now={now}
      phase={phase}
      startedAt={startedAt}
      onEdited={onEdited}
      onFinished={onFinished}
      onEvent={(event, data) => {
        onEvent(event, data);
        if (event === "preview") setReady(true);
        else if (event === "health" && (data as Health).status === "noData" && phase === "upcoming") setReady(false);
      }}
      preview={
        <>
          <video ref={video} muted={muted} autoPlay playsInline className="size-full object-contain" />
          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black px-6 text-center text-white">
              {connected ? <span className="size-8 animate-spin rounded-full border-3 border-white/30 border-t-white" /> : <Icon name="goLive" size={40} />}
              <p className="text-sm">{connected ? "Preparing stream preview" : "Connect your streaming software to start preview"}</p>
            </div>
          )}
          {ready && !connected && phase === "live" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 px-6 text-center text-white">
              <p className="text-[15px] font-medium">Your encoder disconnected</p>
              <p className="text-[13px]">{settings.autoStop ? "Reconnect within a minute to keep your stream going" : "Viewers are waiting for your stream to come back"}</p>
            </div>
          )}
          {ready && (
            <button onClick={() => setMuted(!muted)} className="absolute right-3 bottom-3 rounded-sm bg-black/60 px-2 py-1 text-xs font-medium text-white hover:bg-black/80">
              {muted ? "Unmute" : "Mute"}
            </button>
          )}
        </>
      }
      status={<HealthChip health={health} />}
      action={
        !canEdit ? null : phase === "live" ? (
          <EndButton onEnd={() => endStreamNow(stream.id)} />
        ) : (
          phase === "upcoming" &&
          (!settings.autoStart || ready) && (
            <button disabled={!ready || starting} onClick={go} className="h-9 rounded-sm bg-[#cc0000] px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
              Go live
            </button>
          )
        )
      }
      tabs={[
        {
          label: "Stream settings",
          content: (
            <EncoderSettings
              keys={keys}
              port={port}
              settings={settings}
              started={phase !== "upcoming"}
              onChange={(patch) => {
                if (patch.latency || patch.key) setReady(false);
                change(patch);
              }}
            />
          ),
        },
        { label: "Stream health", content: <StreamHealth health={health} notes={notes} now={now} /> },
      ]}
    />
  );
}
