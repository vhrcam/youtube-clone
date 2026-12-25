"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { removeStream } from "@/lib/actions/broadcast";
import type { RoomStream } from "@/lib/streamTypes";
import { useCan } from "../Access";
import { VISIBILITY } from "./LiveRoom";
import StreamDialog, { blankStream } from "./StreamDialog";

const roomOf = (s: RoomStream) => `/studio/live/${s.settings.source === "webcam" ? "webcam" : "stream"}?v=${s.id}`;

const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const time = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function Options({ stream, onEdit, onDelete }: { stream: RoomStream; onEdit: () => void; onDelete: () => void }) {
  const canEdit = useCan("edit");
  const canManage = useCan("manage");
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const pick = (run: () => void) => () => {
    close();
    run();
  };
  return (
    <div ref={ref} className="relative">
      <button aria-label="Options" title="Options" onClick={() => setOpen(!open)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-9 right-0 w-max min-w-[220px]">
          <MenuItem href={roomOf(stream)} icon={<Icon name="goLive" />}>
            Open control room
          </MenuItem>
          {canEdit && (
            <MenuItem icon={<Icon name="edit" />} onClick={pick(onEdit)}>
              Edit
            </MenuItem>
          )}
          <MenuItem
            icon={<Icon name="copy" />}
            onClick={pick(() => {
              void navigator.clipboard.writeText(`${location.origin}/watch?v=${stream.id}`);
              toast("Link copied to clipboard");
            })}
          >
            Get shareable link
          </MenuItem>
          {canManage && stream.live !== "live" && (
            <MenuItem icon={<Icon name="trash" />} onClick={pick(onDelete)}>
              Delete
            </MenuItem>
          )}
        </MenuPanel>
      )}
    </div>
  );
}

export default function ManageStreams({ streams, recent, members }: { streams: RoomStream[]; recent: RoomStream[]; members: boolean }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [dialog, setDialog] = useState<"schedule" | RoomStream | null>(null);
  const [deleting, setDeleting] = useState<RoomStream | null>(null);
  const close = useCallback(() => setDialog(null), []);
  const editing = dialog && dialog !== "schedule" ? dialog : null;

  const remove = async () => {
    if (!deleting) return;
    const result = await removeStream(deleting.id);
    setDeleting(null);
    toast("error" in result ? result.error : "Stream deleted");
    router.refresh();
  };

  return (
    <div className="px-4 pt-6 pb-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[25px] font-medium">Manage</h1>
        {canEdit && (
          <button onClick={() => setDialog("schedule")} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase dark:text-[#0f0f0f]">
            Schedule stream
          </button>
        )}
      </div>
      {streams.length ? (
        <div className="mt-6 rounded-lg border border-studio-border bg-studio-card">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="h-12 border-b border-studio-border text-muted">
                <th className="pl-4 font-medium sm:pl-6">Live stream</th>
                <th className="hidden w-40 font-medium xl:table-cell">Type</th>
                <th className="hidden w-32 font-medium md:table-cell">Visibility</th>
                <th className="w-28 font-medium sm:w-36">Scheduled start</th>
                <th className="hidden w-28 pr-4 text-right font-medium lg:table-cell">Viewers</th>
                <th className="w-14" />
              </tr>
            </thead>
            <tbody>
              {streams.map((s) => {
                const [icon, visibility] = VISIBILITY[s.visibility];
                return (
                  <tr key={s.id} className="h-[92px] border-b border-studio-border last:border-0 hover:bg-studio-bg">
                    <td className="py-3 pr-3 pl-4 sm:pl-6">
                      <Link href={roomOf(s)} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                        <span className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={s.thumbnail} alt="" className="size-full object-cover" />
                          <span className={`absolute right-1 bottom-1 rounded-sm px-1 text-xs font-medium text-white ${s.live === "live" ? "[background:rgba(225,0,45,0.9)]" : "bg-black/80"}`}>{s.live === "live" ? "LIVE" : "UPCOMING"}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-2 hover:underline">{s.title}</span>
                          <span className="line-clamp-1 text-xs text-muted">{s.description || "Add description"}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="hidden xl:table-cell">{s.settings.source === "webcam" ? "Webcam" : "Streaming software"}</td>
                    <td className="hidden md:table-cell">
                      <span className="flex items-center gap-2">
                        <Icon name={icon} size={18} className={s.visibility === "public" ? "text-[#2ba640]" : "text-muted"} />
                        {visibility}
                      </span>
                    </td>
                    <td suppressHydrationWarning>
                      {s.live === "live" ? (
                        "Live now"
                      ) : s.at ? (
                        <>
                          {day(s.at)}
                          <span className="block text-xs text-muted">{time(s.at)}</span>
                        </>
                      ) : (
                        <span className="text-muted">Not scheduled</span>
                      )}
                    </td>
                    <td className="hidden pr-4 text-right tabular-nums lg:table-cell">{s.watching.toLocaleString("en-US")}</td>
                    <td className="pr-2 sm:pr-4">
                      <Options stream={s} onEdit={() => setDialog(s)} onDelete={() => setDeleting(s)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center rounded-lg border border-studio-border bg-studio-card px-6 py-16 text-center">
          <Icon name="scheduled" size={48} className="text-muted" />
          <p className="mt-4 text-[15px] font-medium">No upcoming streams</p>
          <p className="mt-1 text-[13px] text-muted">Schedule a stream so your viewers can set a reminder and show up on time</p>
        </div>
      )}
      <p className="mt-4 text-[13px] text-muted">
        Looking for past streams?{" "}
        <Link href="/studio/content?tab=live" className="text-blue hover:underline">
          See them in Channel content
        </Link>
      </p>
      {dialog && (
        <StreamDialog
          id={editing?.id}
          schedule={dialog === "schedule"}
          initial={editing ?? blankStream()}
          recent={recent}
          thumbnail={editing?.thumbnail}
          members={members}
          onClose={close}
          onDone={() => {
            toast(editing ? "Changes saved" : "Stream scheduled");
            close();
            router.refresh();
          }}
        />
      )}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
          <div role="dialog" aria-label="Delete stream" className="w-[440px] max-w-full rounded-xl bg-studio-card p-6 shadow-2xl">
            <h2 className="text-xl font-medium">Delete this stream?</h2>
            <p className="mt-3 text-[15px] text-muted">
              &quot;{deleting.title}&quot; and its page will be gone for good{deleting.at ? ", along with any reminders viewers set" : ""}.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                Cancel
              </button>
              <button onClick={remove} className="h-9 rounded-sm px-4 text-sm font-medium text-[#cc0000] uppercase hover:bg-hover dark:text-[#ff4e45]">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
