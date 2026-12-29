"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { retractRequest, stopPreventing } from "@/lib/actions/copyright";
import type { RemovalRequest } from "@/lib/copyright";
import { type Work, WORKS } from "@/lib/copyrightTypes";
import { formatDate, formatDuration } from "@/lib/format";
import { useCan } from "../Access";
import usePages from "../Pager";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import VideoCell from "./VideoCell";

export const appears = (w: Work) => (w.from == null || w.to == null ? "Entire video" : `${formatDuration(w.from)} – ${formatDuration(w.to)}`);

function status(r: RemovalRequest): [string, string] {
  if (r.status === "scheduled") return r.video ? ["Scheduled", `Removal on ${formatDate(r.removalAt)}`] : ["Resolved", "Deleted by the uploader"];
  if (r.status === "removed") return ["Removed", formatDate(r.removalAt)];
  if (r.status === "countered") return ["Counter notification", `Respond by ${formatDate(r.counter!.due)}`];
  return [r.status === "retracted" ? "Retracted" : "Reinstated", ""];
}

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-xs font-medium text-muted">{label}</dt>
    <dd className="mt-1">{children}</dd>
  </div>
);

export default function Requests({ rows }: { rows: RemovalRequest[] }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ r: RemovalRequest; what: "retract" | "prevent" } | null>(null);
  const [pending, start] = useTransition();
  const { shown, pager } = usePages(rows);
  if (!rows.length) {
    return (
      <div className="-mx-8 flex flex-col items-center border-t border-studio-border py-24 text-center">
        <Icon name="copyright" size={96} className="text-muted" />
        <p className="mt-6 text-base">No removal requests</p>
        <p className="mt-1 max-w-[420px] text-sm text-muted">When you ask YouTube to remove a video that uses your work, it shows up here.</p>
      </div>
    );
  }
  const confirm = () =>
    start(async () => {
      const { r, what } = asking!;
      if (what === "retract") await retractRequest(r.id);
      else await stopPreventing(r.id);
      toast(what === "retract" ? "Request retracted" : "Prevent Copies turned off");
      setAsking(null);
      router.refresh();
    });
  return (
    <>
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">Video</th>
              <th className="w-[130px] pl-4 font-medium">Date submitted</th>
              <th className="w-[190px] pl-4 font-medium">Status</th>
              <th className="w-[170px] pl-4 font-medium">Automatically prevented</th>
              <th className="w-[130px] pl-4 font-medium">Find matches</th>
              <th className="w-20 pr-8" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const expanded = open === r.id;
              const held = r.status === "removed" || r.status === "countered";
              const watching = held && r.prevent;
              const [state, note] = status(r);
              return (
                <Fragment key={r.id}>
                  <tr onClick={() => setOpen(expanded ? null : r.id)} className={`h-[86px] cursor-pointer hover:bg-chip/50 ${expanded ? "" : "border-b border-studio-border"}`}>
                    <td className="py-2 pl-8">
                      <VideoCell title={r.title} by={r.channel.name} thumbnail={r.video?.thumbnail} />
                    </td>
                    <td className="pl-4">{formatDate(r.createdAt)}</td>
                    <td className="pl-4">
                      {state}
                      {note && <span className="block text-xs text-muted">{note}</span>}
                    </td>
                    <td className="pl-4">
                      {watching ? "Active" : "Inactive"}
                      {(watching || r.prevented > 0) && <span className="block text-xs text-muted">{`${r.prevented} video${r.prevented === 1 ? "" : "s"}`}</span>}
                    </td>
                    <td className="pl-4">
                      {watching ? "Active" : "Inactive"}
                      {watching && <span className="block text-xs text-muted">{`${r.matches} match${r.matches === 1 ? "" : "es"}`}</span>}
                    </td>
                    <td className="pr-8 text-right">
                      <button type="button" aria-label={expanded ? "Collapse" : "Expand"} aria-expanded={expanded} className="inline-flex size-10 items-center justify-center rounded-full hover:bg-hover">
                        <Icon name={expanded ? "chevronUp" : "chevronDown"} />
                      </button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="border-b border-studio-border">
                      <td colSpan={6} className="px-8 pt-2 pb-6">
                        <dl className="grid grid-cols-3 gap-6">
                          <Fact label="Your content">
                            {r.work.link ? (
                              <a href={r.work.link} target="_blank" rel="noreferrer" className="hover:underline">
                                {r.work.title}
                              </a>
                            ) : (
                              r.work.title
                            )}
                            <span className="block text-xs text-muted">{WORKS[r.work.type]}</span>
                          </Fact>
                          <Fact label="Where it appears">{appears(r.work)}</Fact>
                          <Fact label="Removal options">
                            <label className="flex items-center gap-3">
                              <input type="checkbox" checked={r.prevent} disabled={!canEdit || !r.prevent} onChange={() => setAsking({ r, what: "prevent" })} className="size-[18px] accent-text" />
                              Prevent Copies
                            </label>
                          </Fact>
                        </dl>
                        {r.counter && (
                          <div className="mt-5 rounded-lg bg-chip p-4">
                            <p className="font-medium">{`Counter notification from ${r.counter.name}`}</p>
                            <p className="mt-2 leading-5 whitespace-pre-line">{r.counter.reason}</p>
                            {r.status === "countered" && <p className="mt-2 text-muted">{`The video goes back up on ${formatDate(r.counter.due)} unless you respond with evidence of legal action by then.`}</p>}
                          </div>
                        )}
                        <div className="mt-5 flex gap-2">
                          {watching && (
                            <Link href={`/studio/copyright?list=matches&request=${r.id}`} className={secondary}>
                              View matches
                            </Link>
                          )}
                          {canEdit && (held || (r.status === "scheduled" && r.video)) && (
                            <button type="button" onClick={() => setAsking({ r, what: "retract" })} className={secondary}>
                              {held ? "Retract removal" : "Retract request"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
      {asking && (
        <StudioDialog
          title={asking.what === "prevent" ? "Turn off Prevent Copies?" : asking.r.status === "scheduled" ? "Retract request?" : "Retract removal?"}
          width={480}
          onClose={() => setAsking(null)}
          actions={
            <>
              <button type="button" onClick={() => setAsking(null)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={confirm} className={primary}>
                {asking.what === "prevent" ? "Turn off" : "Retract"}
              </button>
            </>
          }
        >
          <p className="text-sm">
            {asking.what === "prevent"
              ? "New copies of this video won't be blocked anymore. Videos that were already prevented won't be restored, and you can't turn this back on."
              : asking.r.status === "scheduled"
                ? "The video stays on YouTube and its uploader won't get a copyright strike."
                : "The video goes back up and the copyright strike is cleared from the uploader's channel."}
          </p>
        </StudioDialog>
      )}
    </>
  );
}
