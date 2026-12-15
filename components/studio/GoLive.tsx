"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { useLiveEvents, waitForIce } from "@/components/live/useLiveEvents";
import { endLive, goLive } from "@/lib/actions/live";
import { CATEGORIES } from "@/lib/categories";
import { formatDuration } from "@/lib/format";
import { Box } from "./DetailsForm";

type Chat = { id: string; text: string; author: { name: string; avatar: string | null } };

export default function GoLive({ channel }: { channel: { name: string; avatar: string | null } }) {
  const preview = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("People & Blogs");
  const [id, setId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"setup" | "live" | "saving" | "done">("setup");
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [viewers, setViewers] = useState(0);
  const [chat, setChat] = useState<Chat[]>([]);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(0);
  const peers = useRef(new Map<string, RTCPeerConnection>());
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const openCamera = useCallback(async () => {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true });
      setStream(media);
      setError(null);
    } catch {
      setError("Allow camera and microphone access to go live");
    }
  }, []);

  useEffect(() => {
    queueMicrotask(openCamera);
  }, [openCamera]);

  useEffect(() => {
    if (preview.current && stream) preview.current.srcObject = stream;
  }, [stream, phase]);

  useEffect(() => {
    if (phase !== "live") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(timer);
      window.removeEventListener("beforeunload", warn);
    };
  }, [phase]);

  useLiveEvents(
    id ? [`broadcast:${id}`, `live:${id}`] : [],
    async (event, data) => {
      if (!id || !stream) return;
      if (event === "join") {
        const { peerId, offer } = data as { peerId: string; offer: RTCSessionDescriptionInit };
        const pc = new RTCPeerConnection();
        for (const track of stream.getTracks()) pc.addTrack(track, stream);
        peers.current.set(peerId, pc);
        await pc.setRemoteDescription(offer);
        await pc.setLocalDescription(await pc.createAnswer());
        await waitForIce(pc);
        await fetch(`/api/live/${id}/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ peerId, answer: pc.localDescription }) });
      } else if (event === "leave") {
        const { peerId } = data as { peerId: string };
        peers.current.get(peerId)?.close();
        peers.current.delete(peerId);
      } else if (event === "viewers") setViewers((data as { count: number }).count);
      else if (event === "chat") setChat((c) => [...c.slice(-199), data as Chat]);
    },
    phase === "live",
  );

  const start = async () => {
    if (!stream || !preview.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    canvas.getContext("2d")?.drawImage(preview.current, 0, 0, 1280, 720);
    const snapshot = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    const form = new FormData();
    form.set("title", title);
    form.set("description", description);
    form.set("category", category);
    if (snapshot) form.set("snapshot", snapshot, "snapshot.jpg");
    const result = await goLive(form);
    if ("error" in result) return setError(result.error);
    chunks.current = [];
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") ? "video/webm;codecs=vp8,opus" : "video/webm", videoBitsPerSecond: 1_500_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.start(1000);
    recorder.current = rec;
    setId(result.id);
    setStartedAt(Date.now());
    setNow(Date.now());
    setPhase("live");
  };

  const stop = async () => {
    if (!id) return;
    await endLive(id);
    for (const pc of peers.current.values()) pc.close();
    peers.current.clear();
    const rec = recorder.current;
    if (!rec) return;
    setPhase("saving");
    rec.onstop = () => {
      const blob = new Blob(chunks.current, { type: "video/webm" });
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", `/api/live/${id}/recording`);
      xhr.upload.onprogress = (e) => e.lengthComputable && setSaved(Math.floor((e.loaded / e.total) * 100));
      xhr.onload = () => setPhase("done");
      xhr.onerror = () => setError("Your stream couldn't be saved");
      xhr.send(blob);
    };
    rec.stop();
    for (const t of stream?.getTracks() ?? []) t.stop();
  };

  const send = async () => {
    if (!id || !text.trim()) return;
    const message = text;
    setText("");
    await fetch(`/api/live/${id}/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: message }) });
  };

  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[25px] font-medium">{phase === "setup" ? "Go live" : "Live control room"}</h1>
        {phase === "live" && (
          <button onClick={stop} className="h-9 rounded-sm bg-[#cc0000] px-4 text-sm font-medium text-white uppercase">
            End stream
          </button>
        )}
      </div>
      <div className="mt-6 flex flex-col gap-6 xl:flex-row">
        <div className="min-w-0 flex-1">
          <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
            {phase === "done" || phase === "saving" ? (
              <div className="flex size-full flex-col items-center justify-center text-white">
                <p className="text-xl">{phase === "saving" ? `Saving your stream ... ${saved}%` : "Stream ended"}</p>
                {phase === "done" && id && (
                  <Link href={`/studio/video/${id}/edit`} className="mt-4 h-9 rounded-sm bg-blue px-4 text-sm leading-9 font-medium text-white uppercase">
                    Edit the replay
                  </Link>
                )}
              </div>
            ) : (
              <video ref={preview} autoPlay muted playsInline className="size-full object-contain" />
            )}
            {phase === "live" && (
              <div className="absolute top-3 left-3 flex items-center gap-2 text-sm font-medium text-white">
                <span className="rounded-sm bg-[#cc0000] px-2 py-0.5">LIVE</span>
                <span className="rounded-sm bg-black/60 px-2 py-0.5">{formatDuration((now - startedAt) / 1000)}</span>
                <span className="flex items-center gap-1 rounded-sm bg-black/60 px-2 py-0.5">
                  <Icon name="account" size={16} />
                  {viewers}
                </span>
              </div>
            )}
          </div>
          {error && (
            <p className="mt-3 flex items-center gap-3 text-sm text-[#cc0000]">
              {error}
              {!stream && (
                <button onClick={openCamera} className="h-8 rounded-sm px-3 font-medium text-blue uppercase hover:bg-blue-hover">
                  Try again
                </button>
              )}
            </p>
          )}
          {phase === "setup" ? (
            <div className="mt-6 max-w-[720px] space-y-4">
              <Box label="Title (required)" count={title.length} max={100}>
                <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 100))} placeholder="Add a title that describes your stream" className="mt-1 w-full bg-transparent text-[15px] outline-none" />
              </Box>
              <Box label="Description" count={description.length} max={5000}>
                <textarea value={description} onChange={(e) => setDescription(e.target.value.slice(0, 5000))} rows={3} placeholder="Tell viewers about your stream" className="mt-1 w-full resize-y bg-transparent text-[15px] outline-none" />
              </Box>
              <Box label="Category">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none">
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-studio-card">
                      {c}
                    </option>
                  ))}
                </select>
              </Box>
              <button disabled={!stream || !title.trim()} onClick={start} className="h-9 rounded-sm bg-[#cc0000] px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
                Go live
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <h2 className="text-lg">{title}</h2>
              {id && (
                <a href={`/watch?v=${id}`} target="_blank" rel="noreferrer" className="text-sm text-blue">
                  /watch?v={id}
                </a>
              )}
            </div>
          )}
        </div>
        {phase !== "setup" && (
          <aside className="flex h-[480px] w-full flex-col rounded-lg border border-studio-border bg-studio-card xl:w-[360px]">
            <h3 className="border-b border-studio-border px-4 py-3 text-base">Live chat</h3>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {chat.length ? (
                chat.map((m) => (
                  <p key={m.id} className="flex gap-2 text-[13px]">
                    <Avatar src={m.author.avatar} name={m.author.name} size={24} />
                    <span>
                      <span className="mr-2 text-muted">{m.author.name}</span>
                      {m.text}
                    </span>
                  </p>
                ))
              ) : (
                <p className="text-[13px] text-muted">Welcome to live chat! Messages show up here.</p>
              )}
            </div>
            {phase === "live" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex items-center gap-2 border-t border-studio-border p-3"
              >
                <Avatar src={channel.avatar} name={channel.name} size={24} />
                <input value={text} onChange={(e) => setText(e.target.value.slice(0, 200))} placeholder="Chat..." className="flex-1 border-b border-studio-border bg-transparent py-1 text-[13px] outline-none focus:border-text" />
                <button aria-label="Send" disabled={!text.trim()} className="text-blue disabled:text-muted">
                  <Icon name="chevronRight" />
                </button>
              </form>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
