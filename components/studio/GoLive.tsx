"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { useLiveEvents, waitForIce } from "@/components/live/useLiveEvents";
import type { LivePoll } from "@/components/live/useLiveViewer";
import { toast } from "@/components/Toast";
import { deleteScheduled, endLive, goLive, goLiveScheduled, scheduleLive } from "@/lib/actions/live";
import { CATEGORIES } from "@/lib/categories";
import { formatDuration } from "@/lib/format";
import { Box } from "./DetailsForm";

type Chat = { id: string; text: string; author: { id: string; name: string; avatar: string | null } };

const SLOW = [
  [0, "Off"],
  [5, "5 seconds"],
  [10, "10 seconds"],
  [30, "30 seconds"],
  [60, "1 minute"],
  [120, "2 minutes"],
  [300, "5 minutes"],
] as const;

const moderate = (id: string, body: Record<string, unknown>, action = "moderate") =>
  fetch(`/api/live/${id}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

function MessageMenu({ onPick }: { onPick: (op: "remove" | "timeout" | "hide") => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative ml-auto shrink-0">
      <button onClick={() => setOpen(!open)} aria-label="Message options" className="flex size-6 items-center justify-center rounded-full opacity-0 group-hover:opacity-100 hover:bg-hover">
        <Icon name="more" size={18} />
      </button>
      {open && (
        <span className="absolute top-6 right-0 z-10 block w-56 rounded-lg bg-studio-card py-2 shadow-xl ring-1 ring-studio-border">
          {(
            [
              ["remove", "Remove"],
              ["timeout", "Put user in timeout"],
              ["hide", "Hide user on this channel"],
            ] as const
          ).map(([op, label]) => (
            <button
              key={op}
              onClick={() => {
                setOpen(false);
                onPick(op);
              }}
              className="block w-full px-4 py-2 text-left text-[13px] hover:bg-hover"
            >
              {label}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
export type Upcoming = { id: string; title: string; description: string; category: string; at: number };

const when = (ms: number) => new Date(ms).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

function localInput(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function GoLive({ channel, upcoming, members = false }: { channel: { name: string; avatar: string | null }; upcoming: Upcoming[]; members?: boolean }) {
  const router = useRouter();
  const preview = useRef<HTMLVideoElement>(null);
  const [later, setLater] = useState(false);
  const [at, setAt] = useState("");
  const [scheduled, setScheduled] = useState<string | null>(null);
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
  const [chatMode, setChatMode] = useState<{ slow: number; subscribersOnly: boolean; membersOnly?: boolean }>({ slow: 0, subscribersOnly: false });
  const [modeMenu, setModeMenu] = useState(false);
  const [poll, setPoll] = useState<LivePoll | null>(null);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [choices, setChoices] = useState(["", "", "", ""]);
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
      else if (event === "removed") setChat((c) => c.filter((m) => !(data as { ids: string[] }).ids.includes(m.id)));
      else if (event === "chatSettings") setChatMode(data as { slow: number; subscribersOnly: boolean; membersOnly?: boolean });
      else if (event === "poll") setPoll(data as LivePoll);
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
    const result = scheduled ? await goLiveScheduled(scheduled, form) : await goLive(form);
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

  const schedule = async () => {
    const form = new FormData();
    form.set("title", title);
    form.set("description", description);
    form.set("category", category);
    form.set("at", String(new Date(at).getTime()));
    const result = await scheduleLive(form);
    if ("error" in result) return setError(result.error);
    setError(null);
    setTitle("");
    setDescription("");
    setLater(false);
    toast("Stream scheduled");
    router.refresh();
  };

  const pick = (u: Upcoming) => {
    setScheduled(u.id);
    setTitle(u.title);
    setDescription(u.description);
    setCategory(u.category);
    setLater(false);
  };

  const remove = async (id: string) => {
    await deleteScheduled(id);
    if (scheduled === id) setScheduled(null);
    toast("Scheduled stream deleted");
    router.refresh();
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
              {!scheduled && (
                <label className="flex cursor-pointer items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    checked={later}
                    onChange={(e) => {
                      setLater(e.target.checked);
                      if (e.target.checked && !at) setAt(localInput(Math.ceil((Date.now() + 3_600_000) / 900_000) * 900_000));
                    }}
                    className="size-4 accent-[#065fd4]"
                  />
                  Schedule for later
                </label>
              )}
              {later && (
                <Box label="Date and time">
                  <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none [color-scheme:light_dark]" />
                </Box>
              )}
              {scheduled && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  Going live on your scheduled stream
                  <button onClick={() => setScheduled(null)} className="h-8 rounded-sm px-2 font-medium text-blue uppercase hover:bg-blue-hover">
                    Cancel
                  </button>
                </p>
              )}
              {later ? (
                <button disabled={!title.trim() || !at} onClick={schedule} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
                  Schedule
                </button>
              ) : (
                <button disabled={!stream || !title.trim()} onClick={start} className="h-9 rounded-sm bg-[#cc0000] px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
                  Go live
                </button>
              )}
              {upcoming.length > 0 && (
                <section className="pt-6">
                  <h2 className="text-base font-medium">Upcoming streams</h2>
                  <div className="mt-3 divide-y divide-studio-border rounded border border-studio-border">
                    {upcoming.map((u) => (
                      <div key={u.id} className={`flex items-center gap-4 p-3 ${scheduled === u.id ? "bg-hover" : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/vi/${u.id}/mqdefault.jpg`} alt="" className="aspect-video w-[120px] shrink-0 rounded object-cover" />
                        <div className="min-w-0 flex-1">
                          <a href={`/watch?v=${u.id}`} target="_blank" rel="noreferrer" className="line-clamp-1 text-[15px] hover:underline">
                            {u.title}
                          </a>
                          <p className="text-xs text-muted">Scheduled for {when(u.at)}</p>
                        </div>
                        <button onClick={() => pick(u)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                          Go live
                        </button>
                        <button onClick={() => remove(u.id)} aria-label="Delete scheduled stream" className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                          <Icon name="trash" size={20} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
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
            <div className="relative flex items-center border-b border-studio-border py-2 pr-2 pl-4">
              <h3 className="flex-1 text-base">Live chat</h3>
              {phase === "live" && id && (
                <button onClick={() => setAsking(!asking)} aria-label="Start a poll" title="Start a poll" className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="poll" size={20} />
                </button>
              )}
              {phase === "live" && id && (
                <button onClick={() => setModeMenu(!modeMenu)} aria-label="Chat settings" className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="settings" size={20} />
                </button>
              )}
              {modeMenu && id && (
                <div className="absolute top-12 right-2 z-10 w-64 space-y-3 rounded-lg bg-studio-card p-4 shadow-xl ring-1 ring-studio-border">
                  <label className="block text-[13px]">
                    Slow mode
                    <select
                      value={chatMode.slow}
                      onChange={(e) => moderate(id, { ...chatMode, slow: Number(e.target.value) }, "settings")}
                      className="mt-1 block h-9 w-full rounded border border-studio-border bg-studio-card px-2"
                    >
                      {SLOW.map(([n, label]) => (
                        <option key={n} value={n}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 text-[13px]">
                    <input type="checkbox" checked={chatMode.subscribersOnly} onChange={(e) => moderate(id, { ...chatMode, subscribersOnly: e.target.checked }, "settings")} className="size-4 accent-[#065fd4]" />
                    Subscribers-only chat
                  </label>
                  {members && (
                    <label className="flex cursor-pointer items-center gap-3 text-[13px]">
                      <input type="checkbox" checked={Boolean(chatMode.membersOnly)} onChange={(e) => moderate(id, { ...chatMode, membersOnly: e.target.checked }, "settings")} className="size-4 accent-[#065fd4]" />
                      Members-only chat
                    </label>
                  )}
                </div>
              )}
            </div>
            {asking && id && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await moderate(id, { question, options: choices }, "poll");
                  const d = (await res.json()) as { error?: string };
                  if (d.error) return toast(d.error);
                  setAsking(false);
                  setQuestion("");
                  setChoices(["", "", "", ""]);
                }}
                className="space-y-2 border-b border-studio-border p-4"
              >
                <input value={question} maxLength={140} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a question" className="h-9 w-full rounded border border-studio-border bg-transparent px-2 text-[13px] outline-none focus:border-blue" />
                {choices.map((c, i) => (
                  <input
                    key={i}
                    value={c}
                    maxLength={30}
                    onChange={(e) => setChoices(choices.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder={`Option ${i + 1}${i > 1 ? " (optional)" : ""}`}
                    className="h-9 w-full rounded border border-studio-border bg-transparent px-2 text-[13px] outline-none focus:border-blue"
                  />
                ))}
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setAsking(false)} className="h-8 rounded-sm px-3 text-[13px] font-medium uppercase hover:bg-hover">
                    Cancel
                  </button>
                  <button disabled={!question.trim() || choices.filter((c) => c.trim()).length < 2} className="h-8 rounded-sm bg-blue px-3 text-[13px] font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
                    Ask
                  </button>
                </div>
              </form>
            )}
            {poll && id && (
              <div className="border-b border-studio-border p-4">
                <p className="flex items-center gap-2 text-xs text-muted">
                  <Icon name="poll" size={16} />
                  {poll.ended ? "Poll ended" : "Poll"} • {poll.total} vote{poll.total === 1 ? "" : "s"}
                </p>
                <p className="mt-1 text-[13px] font-medium">{poll.question}</p>
                <div className="mt-2 space-y-1.5">
                  {poll.options.map((o, i) => {
                    const share = poll.total ? Math.round((poll.counts[i] / poll.total) * 100) : 0;
                    return (
                      <div key={i} className="relative overflow-hidden rounded bg-hover px-2 py-1 text-[13px]">
                        <span className="absolute inset-y-0 left-0 bg-blue/25" style={{ width: `${share}%` }} />
                        <span className="relative flex justify-between">
                          {o}
                          <span className="text-muted">{share}%</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                {!poll.ended && (
                  <button onClick={() => moderate(id, { end: true }, "poll")} className="mt-2 h-8 rounded-sm px-2 text-[13px] font-medium text-blue uppercase hover:bg-blue-hover">
                    End poll
                  </button>
                )}
              </div>
            )}
            {(chatMode.slow > 0 || chatMode.subscribersOnly || chatMode.membersOnly) && (
              <p className="border-b border-studio-border px-4 py-2 text-xs text-muted">
                {[chatMode.membersOnly && "Members-only mode", chatMode.subscribersOnly && "Subscribers-only mode", chatMode.slow > 0 && `Slow mode: ${SLOW.find(([n]) => n === chatMode.slow)?.[1]}`].filter(Boolean).join(" • ")}
              </p>
            )}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {chat.length ? (
                chat.map((m) => (
                  <div key={m.id} className="group flex items-start gap-2 text-[13px]">
                    <Avatar src={m.author.avatar} name={m.author.name} size={24} />
                    <span className="min-w-0 flex-1">
                      <span className="mr-2 text-muted">{m.author.name}</span>
                      {m.text}
                    </span>
                    {phase === "live" && id && m.author.name !== channel.name && (
                      <MessageMenu
                        onPick={(op) => {
                          moderate(id, { op, messageId: m.id, channelId: m.author.id });
                          toast(op === "remove" ? "Message removed" : op === "timeout" ? `${m.author.name} is in a 5 minute timeout` : `${m.author.name} is hidden on this channel`);
                        }}
                      />
                    )}
                  </div>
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
