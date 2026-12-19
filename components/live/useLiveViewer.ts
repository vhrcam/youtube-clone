"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveEvents, waitForIce } from "./useLiveEvents";

export type LiveStatus = "connecting" | "live" | "ended" | "error";

export type LiveChatMessage = { id: string; text: string; createdAt: number; author: { id: string; handle: string; name: string; avatar: string | null } };

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true });

export function useLiveViewer(videoId: string, enabled = true, initialViewers = 0) {
  const [peerId] = useState(() => crypto.randomUUID().replace(/-/g, ""));
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [viewers, setViewers] = useState(initialViewers);
  const pc = useRef<RTCPeerConnection | null>(null);

  const join = useCallback(async () => {
    pc.current?.close();
    const conn = new RTCPeerConnection();
    pc.current = conn;
    conn.addTransceiver("video", { direction: "recvonly" });
    conn.addTransceiver("audio", { direction: "recvonly" });
    conn.ontrack = (e) => setStream(e.streams[0] ?? new MediaStream([e.track]));
    conn.onconnectionstatechange = () => {
      if (conn.connectionState === "connected") setStatus("live");
      if (conn.connectionState === "failed") setStatus("error");
    };
    await conn.setLocalDescription(await conn.createOffer());
    await waitForIce(conn);
    const res = await post(`/api/live/${videoId}/join`, { peerId, offer: conn.localDescription });
    if (res.status === 410) setStatus("ended");
    else if (!res.ok) setStatus("error");
  }, [videoId, peerId]);

  useLiveEvents(
    [`live:${videoId}`, `peer:${peerId}`],
    async (event, data) => {
      if (event === "ready") join().catch(() => setStatus("error"));
      else if (event === "answer") await pc.current?.setRemoteDescription((data as { answer: RTCSessionDescriptionInit }).answer);
      else if (event === "viewers") setViewers((data as { count: number }).count);
      else if (event === "ended") setStatus("ended");
    },
    enabled,
  );

  useEffect(() => {
    if (!enabled) return;
    return () => {
      pc.current?.close();
      pc.current = null;
      post(`/api/live/${videoId}/leave`, { peerId }).catch(() => {});
    };
  }, [enabled, videoId, peerId]);

  return { stream, status, viewers };
}

export type LiveChatSettings = { slow: number; subscribersOnly: boolean };
export type LivePoll = { id: string; question: string; options: string[]; counts: number[]; total: number; ended: boolean; mine: number | null };

export function useLiveChat(videoId: string, enabled = true) {
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [settings, setSettings] = useState<LiveChatSettings>({ slow: 0, subscribersOnly: false });
  const [poll, setPoll] = useState<LivePoll | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch(`/api/live/${videoId}/chat`)
      .then((r) => r.json())
      .then((d: { messages?: LiveChatMessage[]; settings?: LiveChatSettings; poll?: LivePoll | null }) => {
        if (cancelled) return;
        if (d.messages) setMessages(d.messages);
        if (d.settings) setSettings(d.settings);
        if (d.poll) setPoll(d.poll);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [videoId, enabled]);

  useLiveEvents(
    [`live:${videoId}`],
    (event, data) => {
      if (event === "chat") setMessages((m) => (m.some((x) => x.id === (data as LiveChatMessage).id) ? m : [...m.slice(-199), data as LiveChatMessage]));
      else if (event === "removed") setMessages((m) => m.filter((x) => !(data as { ids: string[] }).ids.includes(x.id)));
      else if (event === "chatSettings") setSettings(data as LiveChatSettings);
      else if (event === "poll") {
        const next = data as LivePoll;
        setPoll((p) => ({ ...next, mine: p?.id === next.id ? p.mine : null }));
      }
    },
    enabled,
  );

  const send = useCallback(
    async (text: string) => {
      const res = await post(`/api/live/${videoId}/chat`, { text });
      const d = (await res.json().catch(() => ({}))) as { error?: string; message?: LiveChatMessage };
      if (d.message) setMessages((m) => (m.some((x) => x.id === d.message!.id) ? m : [...m.slice(-199), d.message!]));
      return d.error ? { error: d.error } : { ok: true as const };
    },
    [videoId],
  );

  const vote = useCallback(
    async (option: number) => {
      if (!poll) return { error: "No poll" };
      const res = await post(`/api/live/${videoId}/vote`, { pollId: poll.id, option });
      const d = (await res.json().catch(() => ({}))) as { error?: string; poll?: LivePoll };
      if (d.poll) setPoll(d.poll);
      return d.error ? { error: d.error } : { ok: true as const };
    },
    [videoId, poll],
  );

  return { messages, send, settings, poll, vote };
}

export function usePremiere(videoId: string, enabled = true, initialViewers = 0) {
  const [viewers, setViewers] = useState(initialViewers);

  useLiveEvents(
    [`live:${videoId}`],
    (event, data) => {
      if (event === "viewers") setViewers((data as { count: number }).count);
    },
    enabled,
  );

  useEffect(() => {
    if (!enabled) return;
    const peerId = crypto.randomUUID().replace(/-/g, "");
    post(`/api/live/${videoId}/attend`, { peerId })
      .then((r) => r.json())
      .then((d: { count?: number }) => {
        if (d.count != null) setViewers(d.count);
      })
      .catch(() => {});
    return () => {
      post(`/api/live/${videoId}/leave`, { peerId }).catch(() => {});
    };
  }, [enabled, videoId]);

  return { viewers };
}
