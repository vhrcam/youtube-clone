"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { LiveGoal } from "@/lib/goals";
import type { LiveQna } from "@/lib/qna";
import { pinnedAs } from "@/lib/supers";
import { useLiveEvents } from "./useLiveEvents";

export type LiveStatus = "live" | "ended";

export type LiveChatMessage = {
  id: string;
  text: string;
  createdAt: number;
  author: { id: string; handle: string; name: string; avatar: string | null };
  kind?: "text" | "super_chat" | "super_sticker" | "member" | "poll";
  amount?: number;
  sticker?: string;
  badge?: { url: string; label: string };
  moderator?: boolean;
  held?: boolean;
  gift?: { count: number };
  giftedBy?: string;
  milestone?: { months: number };
  poll?: { question: string; options: { text: string; percent: number }[]; total: number };
};

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true });

export function useLiveViewer(videoId: string, enabled = true, initialViewers = 0) {
  const router = useRouter();
  const [status, setStatus] = useState<LiveStatus>("live");
  const [viewers, setViewers] = useState(initialViewers);
  useLiveEvents(
    [`live:${videoId}`, `watch:${videoId}`],
    (event, data) => {
      if (event === "viewers") setViewers((data as { count: number }).count);
      else if (event === "ended") setStatus("ended");
      else if (event === "deleted") router.refresh();
    },
    enabled,
  );
  return { status, viewers };
}

export function usePremiere(videoId: string, enabled = true, initialViewers = 0) {
  const { viewers } = useLiveViewer(videoId, enabled, initialViewers);
  return { viewers };
}

export type LiveChatSettings = { slow: number; subscribersOnly: boolean; membersOnly?: boolean; reactions?: boolean };
export type LivePoll = { id: string; question: string; options: string[]; counts: number[]; total: number; ended: boolean; mine: number | null };

const place = (list: LiveChatMessage[], message: LiveChatMessage) => [...list.filter((m) => m.id !== message.id), message].sort((a, b) => a.createdAt - b.createdAt).slice(-200);

export function useLiveChat(videoId: string, enabled = true) {
  const router = useRouter();
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [settings, setSettings] = useState<LiveChatSettings>({ slow: 0, subscribersOnly: false });
  const [poll, setPoll] = useState<LivePoll | null>(null);
  const [qna, setQna] = useState<LiveQna | null>(null);
  const [pinned, setPinned] = useState<LiveChatMessage | null>(null);
  const [goal, setGoal] = useState<LiveGoal | null>(null);
  const [goals, setGoals] = useState(false);
  const [tickers, setTickers] = useState<LiveChatMessage[]>([]);
  const [ended, setEnded] = useState(false);
  const [moderator, setModerator] = useState(false);

  const [shown, setShown] = useState(videoId);
  if (shown !== videoId) {
    setShown(videoId);
    setMessages([]);
    setTickers([]);
    setPoll(null);
    setQna(null);
    setPinned(null);
    setGoal(null);
    setEnded(false);
  }

  const load = useCallback(async () => {
    const res = await fetch(`/api/live/${videoId}/chat`).catch(() => null);
    if (!res?.ok) return;
    const d = (await res.json()) as { messages: LiveChatMessage[]; tickers: LiveChatMessage[]; settings: LiveChatSettings; poll: LivePoll | null; qna: LiveQna | null; pinned: LiveChatMessage | null; goal: LiveGoal | null; goals: boolean; moderator: boolean };
    const newest = d.messages.at(-1)?.createdAt ?? 0;
    setMessages((m) => [...d.messages, ...m.filter((x) => x.createdAt > newest && !d.messages.some((y) => y.id === x.id))]);
    setTickers(d.tickers);
    setSettings(d.settings);
    setPoll(d.poll);
    setQna(d.qna);
    setPinned(d.pinned);
    setGoal(d.goal);
    setGoals(d.goals);
    setModerator(d.moderator);
  }, [videoId]);

  useLiveEvents(
    moderator ? [`live:${videoId}`, `mods:${videoId}`] : [`live:${videoId}`],
    (event, data) => {
      if (event === "connected" || event === "reconnected") void load();
      else if (event === "chat") {
        const message = data as LiveChatMessage;
        setMessages((m) => place(m, message));
        if (pinnedAs(message).pin) setTickers((t) => (t.some((x) => x.id === message.id) ? t : [...t, message]));
      } else if (event === "removed") {
        const { ids } = data as { ids: string[] };
        setMessages((m) => m.filter((x) => !ids.includes(x.id)));
        setTickers((t) => t.filter((x) => !ids.includes(x.id)));
        setPinned((p) => (p && ids.includes(p.id) ? null : p));
      } else if (event === "chatSettings") setSettings(data as LiveChatSettings);
      else if (event === "deleted") router.refresh();
      else if (event === "ended") setEnded(true);
      else if (event === "qna") setQna(data as LiveQna | null);
      else if (event === "pinned") setPinned(data as LiveChatMessage | null);
      else if (event === "goal") setGoal(data as LiveGoal | null);
      else if (event === "poll") {
        const next = data as LivePoll;
        setPoll((p) => (next.ended ? null : { ...next, mine: p?.id === next.id ? p.mine : null }));
      }
    },
    enabled,
  );

  const send = useCallback(
    async (text: string, paid?: { amount: number; sticker?: string } | { milestone: true }) => {
      const res = await post(`/api/live/${videoId}/chat`, { text, ...paid });
      const d = (await res.json().catch(() => ({}))) as { error?: string; message?: LiveChatMessage };
      if (d.message) setMessages((m) => place(m, d.message!));
      if (d.message && pinnedAs(d.message).pin) setTickers((t) => (t.some((x) => x.id === d.message!.id) ? t : [...t, d.message!]));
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

  const gift = useCallback(
    async (count: number) => {
      const res = await post(`/api/live/${videoId}/gift`, { count });
      const d = (await res.json().catch(() => ({}))) as { error?: string; sent?: number };
      return d.error ? { error: d.error } : { sent: d.sent ?? 0 };
    },
    [videoId],
  );

  const ask = useCallback(
    async (text: string) => {
      const res = await post(`/api/live/${videoId}/qna`, { op: "ask", text });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      return d.error ? { error: d.error } : { ok: true as const };
    },
    [videoId],
  );

  return { messages, send, settings, poll, vote, tickers, gift, qna, ask, pinned, goal, goals, ended };
}

