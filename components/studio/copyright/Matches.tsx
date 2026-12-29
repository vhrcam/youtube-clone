"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { contactChannels, setArchived } from "@/lib/actions/copyright";
import type { MatchRow } from "@/lib/copyright";
import { letter, MATCH_LIMIT } from "@/lib/copyrightTypes";
import { formatDate, formatDuration } from "@/lib/format";
import { useCan } from "../Access";
import FilterBar, { type Filter, type FilterKind, passes } from "../FilterBar";
import usePages from "../Pager";
import SelectionBar, { barButton } from "../SelectionBar";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import useSort from "../useSort";
import VideoCell from "./VideoCell";

const KINDS: FilterKind<MatchRow>[] = [
  { key: "views", label: "Total views", number: true, get: (m) => m.match.views },
  { key: "subscribers", label: "Subscribers", number: true, get: (m) => m.match.channel.subscribers },
  { key: "video", label: "Video", get: (m) => `${m.match.title} ${m.match.id}` },
];

const RANK = {
  percent: (m: MatchRow) => m.percent,
  date: (m: MatchRow) => m.match.publishedAt,
  views: (m: MatchRow) => m.match.views,
  subscribers: (m: MatchRow) => m.match.channel.subscribers,
};

export default function Matches({ rows, channel, archived = false }: { rows: MatchRow[]; channel: string; archived?: boolean }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [filters, setFilters] = useState<Filter[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  const [pending, start] = useTransition();
  const { by, sign, heading } = useSort<keyof typeof RANK>("date");
  const list = rows.filter((m) => passes(m, KINDS, filters)).sort((a, b) => (RANK[by](b) - RANK[by](a)) * sign);
  const { shown, pager } = usePages(list);
  const chosen = list.filter((m) => selected.includes(m.id));
  const videos = `${chosen.length} video${chosen.length === 1 ? "" : "s"}`;
  const pick = (ids: string[]) => {
    if (ids.length > MATCH_LIMIT) toast(`You can select up to ${MATCH_LIMIT} videos at a time`);
    setSelected(ids.slice(0, MATCH_LIMIT));
  };
  const done = (message: string) => {
    toast(message);
    setSelected([]);
    setWriting(false);
    router.refresh();
  };
  const archive = () =>
    start(async () => {
      await setArchived(selected, !archived);
      done(archived ? `${videos} moved to Matches` : `${videos} archived`);
    });
  const send = () =>
    start(async () => {
      const { error } = await contactChannels(selected);
      done(error ?? `Message sent to ${chosen.length === 1 ? chosen[0].match.channel.name : `${chosen.length} channels`}`);
    });
  return (
    <>
      <div className="-mx-8 border-t border-studio-border px-8">
        {chosen.length > 0 ? (
          <SelectionBar count={chosen.length} onClear={() => setSelected([])}>
            <button type="button" disabled={pending} onClick={archive} className={barButton}>
              {archived ? "Unarchive" : "Archive"}
            </button>
            <button type="button" onClick={() => router.push(`/studio/copyright/new?matches=${selected.join(",")}`)} className={barButton}>
              Request removal
            </button>
            {!archived && (
              <button type="button" onClick={() => setWriting(true)} className={barButton}>
                Contact channel
              </button>
            )}
          </SelectionBar>
        ) : (
          <FilterBar kinds={KINDS} filters={filters} onChange={setFilters} />
        )}
      </div>
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className={canEdit ? "w-16 pl-8" : "w-8"}>
                {canEdit && (
                  <input type="checkbox" aria-label="Select all" checked={shown.length > 0 && shown.every((m) => selected.includes(m.id))} onChange={(e) => pick(e.target.checked ? shown.map((m) => m.id) : [])} className="size-[18px] accent-text" />
                )}
              </th>
              <th className="font-medium">Video</th>
              <th className="w-[220px] pl-4 font-medium">Your video</th>
              <th className="w-[108px] pl-4">{heading("percent", "% match")}</th>
              <th className="w-[124px] pl-4">{heading("date", "Date")}</th>
              <th className="w-[116px] pl-4 text-right">{heading("views", "Total views")}</th>
              <th className="w-[140px] pr-8 pl-4 text-right">{heading("subscribers", "Subscribers")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id} className="h-[86px] border-b border-studio-border hover:bg-chip/50">
                <td className="pl-8">
                  {canEdit && (
                    <input
                      type="checkbox"
                      aria-label={`Select ${m.match.title}`}
                      checked={selected.includes(m.id)}
                      onChange={(e) => pick(e.target.checked ? [...selected, m.id] : selected.filter((id) => id !== m.id))}
                      className="mt-1 size-[18px] accent-text"
                    />
                  )}
                </td>
                <td className="py-2">
                  <VideoCell title={m.match.title} by={m.match.channel.name} href={`/watch?v=${m.match.id}&t=${m.matchStart}s`} thumbnail={m.match.thumbnail} duration={m.match.duration} />
                </td>
                <td className="pl-4">
                  <a href={`/watch?v=${m.original.id}&t=${m.originalStart}s`} target="_blank" rel="noreferrer" className="line-clamp-2 hover:underline">
                    {m.original.title}
                  </a>
                </td>
                <td className="pl-4">
                  {`${m.percent}%`}
                  <span className="block text-xs text-muted">{formatDuration(m.seconds)}</span>
                </td>
                <td className="pl-4">{formatDate(m.match.publishedAt)}</td>
                <td className="pl-4 text-right">{m.match.views.toLocaleString("en-US")}</td>
                <td className="pr-8 pl-4 text-right">{m.match.channel.subscribers.toLocaleString("en-US")}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="py-16 text-center text-base text-muted">
                  {rows.length ? "No matches fit your filters" : archived ? "No archived matches" : "No matches found"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > 0 && pager}
      {writing && chosen.length > 0 && (
        <StudioDialog
          title="Contact channel"
          width={640}
          scroll
          onClose={() => setWriting(false)}
          actions={
            <>
              <button type="button" onClick={() => setWriting(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={send} className={primary}>
                Send
              </button>
            </>
          }
        >
          <p className="text-sm text-muted">{chosen.length === 1 ? `This message goes to ${chosen[0].match.channel.name}.` : `Each of the ${chosen.length} channels gets this message about its own video.`}</p>
          <p className="mt-4 rounded-lg bg-chip p-4 text-sm leading-5 whitespace-pre-line">{letter(channel, chosen[0].match.title, chosen[0].original.title)}</p>
        </StudioDialog>
      )}
    </>
  );
}
