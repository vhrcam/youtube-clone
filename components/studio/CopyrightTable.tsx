"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { requestRemoval, retractRemoval, setArchived } from "@/lib/actions/copyright";
import type { MatchRow } from "@/lib/copyright";
import { formatCount, formatDate, formatDuration } from "@/lib/format";
import { useCan } from "./Access";

type List = "requests" | "matches" | "archive";

const EMPTY: Record<List, [string, string]> = {
  requests: ["No removal requests yet", "When you ask YouTube to remove a video that copies yours, it shows up here."],
  matches: ["No matches yet", "When another channel uploads a copy of one of your videos, it shows up here."],
  archive: ["No archived matches", "Matches you archive show up here."],
};

const blue = "h-9 shrink-0 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50";

function Thumb({ src, duration }: { src: string; duration: number }) {
  return (
    <span className="relative block h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black/10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="size-full object-cover" />
      <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-xs leading-4 font-medium text-white">{formatDuration(duration)}</span>
    </span>
  );
}

function Matched({ m }: { m: MatchRow }) {
  return (
    <div className="flex gap-4">
      <Thumb src={m.match.thumbnail} duration={m.match.duration} />
      <div className="min-w-0">
        {m.match.visibility === "public" ? (
          <Link href={`/watch?v=${m.match.id}&t=${m.matchStart}s`} className="line-clamp-2 hover:underline">
            {m.match.title}
          </Link>
        ) : (
          <p className="line-clamp-2">{m.match.title}</p>
        )}
        <Link href={`/@${m.match.channel.handle}`} className="text-xs text-muted hover:underline">
          {m.match.channel.name}
        </Link>
      </div>
    </div>
  );
}

function status(m: MatchRow) {
  if (m.status === "scheduled") return `Scheduled: removal on ${formatDate(m.removalAt!)}`;
  if (m.status === "removed") return "Video removed";
  return "Retracted";
}

function RemovalDialog({ m, onClose }: { m: MatchRow; onClose: () => void }) {
  const router = useRouter();
  const [timing, setTiming] = useState<"notice" | "now">("notice");
  const [owner, setOwner] = useState(false);
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      const res = await requestRemoval(m.id, timing);
      if (res.error) return toast(res.error);
      toast(timing === "now" ? "Video removed" : "7-day notice sent");
      onClose();
      router.refresh();
    });
  const option = (value: "notice" | "now", title: string, text: string) => (
    <label className="flex cursor-pointer gap-3 py-2">
      <input type="radio" name="timing" checked={timing === value} onChange={() => setTiming(value)} className="mt-1 size-4 accent-[#065fd4]" />
      <span>
        <span className="block text-[15px]">{title}</span>
        <span className="block text-[13px] text-muted">{text}</span>
      </span>
    </label>
  );
  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Request removal" className="flex w-[min(640px,100%)] flex-col rounded-lg bg-studio-card shadow-xl">
        <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
          <h2 className="text-xl font-medium">Request removal</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="px-6 py-4 text-[13px]">
          <Matched m={m} />
          <p className="mt-4 text-muted">
            Matches {formatDuration(m.seconds)} of your video &ldquo;{m.original.title}&rdquo;, starting at {formatDuration(m.originalStart)}.
          </p>
          <h3 className="mt-5 text-[15px] font-medium">Removal timing</h3>
          {option("notice", "Send a 7-day notice", "The uploader has 7 days to delete the video before YouTube removes it.")}
          {option("now", "Remove now", "The video is taken down right away.")}
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-[15px]">
            <input type="checkbox" checked={owner} onChange={(e) => setOwner(e.target.checked)} className="mt-1 size-4 accent-[#065fd4]" />
            I own the rights to this content, and this channel doesn&apos;t have my permission to use it
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-studio-border px-6 py-3">
          <button onClick={onClose} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
            Cancel
          </button>
          <button onClick={submit} disabled={!owner || pending} className={blue}>
            Submit
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CopyrightTable({ list, rows }: { list: List; rows: MatchRow[] }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [removing, setRemoving] = useState<MatchRow | null>(null);
  if (!rows.length) {
    const [title, text] = EMPTY[list];
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="copyright" size={96} className="text-muted" />
        <p className="mt-6 text-[15px]">{title}</p>
        <p className="mt-1 max-w-[420px] text-[13px] text-muted">{text}</p>
      </div>
    );
  }
  const archive = async (m: MatchRow, archived: boolean) => {
    await setArchived(m.id, archived);
    toast(archived ? "Match archived" : "Match restored");
    router.refresh();
  };
  return (
    <>
      <table className="w-full min-w-[960px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="h-12 border-b border-studio-border text-xs text-muted">
            <th className="pl-4 font-medium">{list === "requests" ? "Video" : "Matched video"}</th>
            <th className="w-56 font-medium">Your video</th>
            {list === "requests" ? (
              <>
                <th className="w-32 font-medium">Submitted</th>
                <th className="w-56 font-medium">Status</th>
              </>
            ) : (
              <>
                <th className="w-32 font-medium">Match length</th>
                <th className="w-24 text-right font-medium">Views</th>
                <th className="w-32 pl-6 font-medium">Upload date</th>
              </>
            )}
            <th className="w-52 pr-4" />
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id} className="h-[92px] border-b border-studio-border hover:bg-studio-bg">
              <td className="py-3 pl-4">
                <Matched m={m} />
              </td>
              <td className="pr-4">
                <Link href={`/watch?v=${m.original.id}&t=${m.originalStart}s`} className="line-clamp-2 hover:underline">
                  {m.original.title}
                </Link>
              </td>
              {list === "requests" ? (
                <>
                  <td>{formatDate(m.requestedAt ?? m.createdAt)}</td>
                  <td>{status(m)}</td>
                </>
              ) : (
                <>
                  <td>
                    {formatDuration(m.seconds)}
                    <span className="block text-xs text-muted">{Math.min(100, Math.round((m.seconds / Math.max(1, m.original.duration)) * 100))}% of your video</span>
                  </td>
                  <td className="text-right">{formatCount(m.match.views)}</td>
                  <td className="pl-6">{m.match.publishedAt ? formatDate(m.match.publishedAt) : "–"}</td>
                </>
              )}
              <td className="pr-4">
                <div className="flex items-center justify-end gap-1">
                  {!canEdit ? null : list === "requests" ? (
                    m.status !== "retracted" && (
                      <button
                        onClick={async () => {
                          await retractRemoval(m.id);
                          toast("Removal request retracted");
                          router.refresh();
                        }}
                        className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover"
                      >
                        Retract
                      </button>
                    )
                  ) : (
                    <>
                      <button onClick={() => setRemoving(m)} className="h-9 rounded-sm px-3 text-sm font-medium whitespace-nowrap text-blue uppercase hover:bg-blue-hover">
                        Request removal
                      </button>
                      <button onClick={() => archive(m, list === "matches")} className="h-9 rounded-sm px-3 text-sm font-medium uppercase hover:bg-hover">
                        {list === "matches" ? "Archive" : "Unarchive"}
                      </button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {removing && <RemovalDialog m={removing} onClose={() => setRemoving(null)} />}
    </>
  );
}
