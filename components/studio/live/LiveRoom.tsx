"use client";

import { type ReactNode, useCallback, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { useLiveEvents } from "@/components/live/useLiveEvents";
import type { LiveChatSettings } from "@/components/live/useLiveViewer";
import { toast } from "@/components/Toast";
import type { EmojiSet } from "@/components/watch/emoji";
import LiveChat from "@/components/watch/LiveChat";
import { formatDuration } from "@/lib/format";
import type { RoomStream, StreamVisibility } from "@/lib/streamTypes";
import { useCan } from "../Access";
import ChatTools from "./ChatTools";
import LiveAnalytics, { StreamFinished, useLiveStats } from "./LiveAnalytics";
import StreamDialog from "./StreamDialog";

export type RoomChannel = { id: string; handle: string; name: string; avatar: string | null };
export type RoomProps = { stream: RoomStream; channel: RoomChannel; members: boolean; emojiSet: EmojiSet; now: number };

export const VISIBILITY: Record<StreamVisibility, [icon: IconName, label: string]> = { public: ["public", "Public"], members: ["community", "Members only"], unlisted: ["unlisted", "Unlisted"], private: ["lock", "Private"] };

const when = (ms: number) => new Date(ms).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-2 text-[15px]">{children}</dd>
    </div>
  );
}

export default function LiveRoom({
  stream,
  channel,
  members,
  emojiSet,
  now,
  phase,
  startedAt,
  preview,
  status,
  action,
  tabs,
  onEvent,
  onEdited,
  onFinished,
}: RoomProps & {
  phase: RoomStream["live"];
  startedAt: number | null;
  preview: ReactNode;
  status: ReactNode;
  action: ReactNode;
  tabs: { label: string; content: ReactNode }[];
  onEvent: (event: string, data: unknown) => void;
  onEdited: () => void;
  onFinished: () => void;
}) {
  const canEdit = useCan("edit");
  const [watching, setWatching] = useState(stream.watching);
  const [mode, setMode] = useState<LiveChatSettings>({ slow: stream.slow, subscribersOnly: stream.who === "subscribers", membersOnly: stream.who === "members", reactions: stream.reactions });
  const [tab, setTab] = useState(tabs[0].label);
  const [editing, setEditing] = useState(false);
  const stats = useLiveStats(stream.id, phase !== "upcoming" && tab === "Analytics");
  const close = useCallback(() => setEditing(false), []);
  const link = `/watch?v=${stream.id}`;
  const [icon, visibility] = VISIBILITY[stream.visibility];
  const all = [...tabs.slice(0, 1), { label: "Analytics", content: <LiveAnalytics stats={phase === "upcoming" ? { points: [], peak: 0, views: 0, likes: 0, messages: 0, averageView: 0, subscribers: 0, seconds: 0 } : stats} watching={watching} /> }, ...tabs.slice(1)];

  useLiveEvents([`broadcast:${stream.id}`, `live:${stream.id}`], (event, data) => {
    if (event === "viewers") setWatching((data as { count: number }).count);
    else if (event === "chatSettings") setMode(data as LiveChatSettings);
    onEvent(event, data);
  });

  return (
    <div className="px-4 pt-6 pb-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[25px] font-medium">Live control room</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              void navigator.clipboard.writeText(new URL(link, location.href).href);
              toast("Link copied to clipboard");
            }}
            className="flex h-9 items-center gap-2 rounded-sm px-3 text-sm font-medium uppercase hover:bg-hover"
          >
            <Icon name="share" size={20} />
            Share
          </button>
          {action}
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-6 xl:flex-row">
        <div className="min-w-0 flex-1 space-y-6">
          <section className="overflow-hidden rounded-lg border border-studio-border bg-studio-card">
            <div className="flex flex-col md:flex-row">
              <div className="w-full shrink-0 md:w-[420px]">
                <div className="relative aspect-video bg-black">
                  {preview}
                  {phase === "live" && startedAt && (
                    <div className="absolute top-3 left-3 flex items-center gap-2 text-xs font-medium text-white">
                      <span className="rounded-sm bg-[#cc0000] px-1.5 py-0.5">LIVE</span>
                      <span className="rounded-sm bg-black/60 px-1.5 py-0.5 tabular-nums">{formatDuration(Math.max(0, (now - startedAt) / 1000))}</span>
                    </div>
                  )}
                </div>
                <div className="flex h-11 items-center px-4">{status}</div>
              </div>
              <div className="min-w-0 flex-1 px-6 py-4">
                <div className="flex items-start gap-4">
                  <Fact label="Title">
                    <span className="line-clamp-2">{stream.title}</span>
                  </Fact>
                  {canEdit && (
                    <button onClick={() => setEditing(true)} className="ml-auto h-9 shrink-0 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                      Edit
                    </button>
                  )}
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4">
                  <Fact label="Category">{stream.category}</Fact>
                  <Fact label="Visibility">
                    <Icon name={icon} size={18} className={stream.visibility === "public" ? "text-[#2ba640]" : "text-muted"} />
                    {visibility}
                  </Fact>
                  <Fact label={phase === "upcoming" ? "Viewers waiting" : "Concurrent viewers"}>{watching.toLocaleString("en-US")}</Fact>
                  <Fact label="Likes">{(stats?.likes ?? stream.likes).toLocaleString("en-US")}</Fact>
                  {stream.at && phase === "upcoming" && (
                    <Fact label="Scheduled for">
                      <span suppressHydrationWarning>{when(stream.at)}</span>
                    </Fact>
                  )}
                </dl>
                <a href={link} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-[13px] text-blue hover:underline">
                  View on watch page
                  <Icon name="external" size={16} />
                </a>
              </div>
            </div>
          </section>
          <section className="rounded-lg border border-studio-border bg-studio-card">
            <div role="tablist" className="flex overflow-x-auto border-b border-studio-border px-6">
              {all.map((t) => (
                <button
                  key={t.label}
                  role="tab"
                  aria-selected={tab === t.label}
                  onClick={() => setTab(t.label)}
                  className={`mr-8 h-12 shrink-0 border-b-2 text-[15px] font-medium ${tab === t.label ? "border-text" : "border-transparent text-muted hover:text-text"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="p-6">{all.find((t) => t.label === tab)?.content}</div>
          </section>
        </div>
        <aside className="flex w-full shrink-0 flex-col gap-2 xl:w-[380px]">
          {canEdit && <ChatTools id={stream.id} mode={mode} members={members} />}
          <div className="h-[560px] xl:h-[calc(100vh-220px)] xl:min-h-[480px]">
            <LiveChat videoId={stream.id} owner={channel} ended={phase === "ended"} me={{ signedIn: true, channel: canEdit ? channel : null }} readOnly={!canEdit} emojiSet={emojiSet} />
          </div>
        </aside>
      </div>
      {editing && (
        <StreamDialog
          id={stream.id}
          initial={stream}
          thumbnail={stream.thumbnail}
          members={members}
          onClose={close}
          onDone={() => {
            setEditing(false);
            toast("Changes saved");
            onEdited();
          }}
        />
      )}
      {phase === "ended" && <StreamFinished id={stream.id} title={stream.title} onClose={onFinished} />}
    </div>
  );
}
