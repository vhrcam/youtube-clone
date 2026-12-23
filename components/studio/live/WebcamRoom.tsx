"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { endStreamNow } from "@/lib/actions/broadcast";
import type { Health } from "@/lib/streamTypes";
import { Field, LatencyPick, Toggle } from "./EncoderSettings";
import EndButton from "./EndButton";
import LiveRoom, { type RoomProps } from "./LiveRoom";
import { sendCamera } from "./sendCamera";
import StreamHealth, { HealthChip } from "./StreamHealth";
import { useCamera } from "./useCamera";
import { useRoom } from "./useRoom";

const select = "h-9 w-full bg-transparent text-[15px] outline-none";

function MicLevel({ stream }: { stream: MediaStream | null }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!stream?.getAudioTracks().length) return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    context.createMediaStreamSource(stream).connect(analyser);
    const wave = new Float32Array(analyser.fftSize);
    let frame = 0;
    const draw = () => {
      analyser.getFloatTimeDomainData(wave);
      const level = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, level * 5)})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      void context.close();
    };
  }, [stream]);
  return (
    <div className="mt-2 h-1 overflow-hidden rounded-full bg-chip" aria-hidden>
      <div ref={bar} className="size-full origin-left scale-x-0 rounded-full bg-[#2ba640]" />
    </div>
  );
}

export default function WebcamRoom({ health: initial, now: start, ...props }: RoomProps & { health: Health }) {
  const { stream } = props;
  const { phase, startedAt, settings, health, notes, connected, now, onEvent, change, onEdited, onFinished } = useRoom(stream, start, initial);
  const camera = useCamera(phase !== "ended");
  const media = camera.stream;
  const preview = useRef<HTMLVideoElement>(null);
  const sender = useRef<ReturnType<typeof sendCamera> | null>(null);
  const [sending, setSending] = useState(false);
  const [muted, setMuted] = useState(false);
  if (phase === "live" && !connected && !sending) setSending(true);
  const on = sending && phase !== "ended";
  const elsewhere = phase === "live" && !sending;

  useEffect(() => {
    if (preview.current) preview.current.srcObject = media;
  }, [media]);

  useEffect(() => {
    for (const track of media?.getAudioTracks() ?? []) track.enabled = !muted;
  }, [media, muted]);

  useEffect(() => {
    if (!on || !media) return;
    const current = sendCamera(stream.id, media);
    sender.current = current;
    return () => current.cancel();
  }, [on, media, stream.id]);

  useEffect(() => {
    if (!on) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    const drop = () => sender.current?.cancel();
    const stay = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || window.confirm("Your camera will stop streaming if you leave this page.")) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", drop);
    document.addEventListener("click", stay, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", drop);
      document.removeEventListener("click", stay, true);
    };
  }, [on]);

  const started = phase !== "upcoming";
  return (
    <LiveRoom
      {...props}
      now={now}
      phase={phase}
      startedAt={startedAt}
      onEvent={onEvent}
      onEdited={onEdited}
      onFinished={onFinished}
      preview={
        <>
          <video ref={preview} muted autoPlay playsInline className="size-full object-contain" />
          {(!media || elsewhere) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black px-6 text-center text-white">
              <Icon name="camera" size={40} />
              <p className="text-sm">{phase === "ended" ? "Your stream has ended" : elsewhere ? "You're streaming from another window" : (camera.error ?? "Opening your camera")}</p>
            </div>
          )}
          {media && media.getAudioTracks().length > 0 && !elsewhere && (
            <button onClick={() => setMuted(!muted)} className={`absolute right-3 bottom-3 rounded-sm px-2 py-1 text-xs font-medium text-white ${muted ? "bg-[#cc0000]" : "bg-black/60 hover:bg-black/80"}`}>
              {muted ? "Unmute microphone" : "Mute microphone"}
            </button>
          )}
        </>
      }
      status={on || started ? <HealthChip health={health} /> : <span className="text-[13px] text-muted">Only you can see this preview</span>}
      action={
        phase === "live" ? (
          <EndButton
            onEnd={async () => {
              await sender.current?.finish();
              await endStreamNow(stream.id);
            }}
          />
        ) : (
          phase === "upcoming" && (
            <button disabled={!media || sending} onClick={() => setSending(true)} className="h-9 rounded-sm bg-[#cc0000] px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
              {sending ? "Starting stream" : "Go live"}
            </button>
          )
        )
      }
      tabs={[
        {
          label: "Stream settings",
          content: (
            <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
              <section className="space-y-3">
                <h3 className="text-[15px] font-medium">Camera and microphone</h3>
                <Field label="Camera">
                  <select aria-label="Camera" value={camera.using("camera")} onChange={(e) => camera.pick("camera", e.target.value)} className={select}>
                    {camera.cameras.map((d) => (
                      <option key={d.deviceId} value={d.deviceId} className="bg-studio-card">
                        {d.label || "Camera"}
                      </option>
                    ))}
                  </select>
                </Field>
                <div>
                  <Field label="Microphone">
                    <select aria-label="Microphone" value={camera.using("mic")} onChange={(e) => camera.pick("mic", e.target.value)} className={select}>
                      {camera.mics.map((d) => (
                        <option key={d.deviceId} value={d.deviceId} className="bg-studio-card">
                          {d.label || "Microphone"}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <MicLevel stream={media} />
                </div>
              </section>
              <div className="space-y-8">
                <LatencyPick value={settings.latency} disabled={started || sending} onChange={(latency) => change({ latency })} />
                <section>
                  <h3 className="mb-1 text-[15px] font-medium">Additional settings</h3>
                  <Toggle label="Enable DVR" help="Let viewers pause, rewind, and continue during your stream" on={settings.dvr} onChange={(dvr) => change({ dvr })} />
                  <Toggle label="Unlist live replay once stream ends" on={settings.unlist} onChange={(unlist) => change({ unlist })} />
                </section>
              </div>
            </div>
          ),
        },
        { label: "Stream health", content: <StreamHealth health={health} notes={notes} now={now} /> },
      ]}
    />
  );
}
