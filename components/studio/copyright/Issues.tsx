"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { reinstateClaim, releaseClaim } from "@/lib/actions/claims";
import { type Issue, REASONS } from "@/lib/copyrightTypes";
import { formatDate, formatDuration } from "@/lib/format";
import { useCan } from "../Access";
import usePages from "../Pager";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import VideoCell from "./VideoCell";

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-xs font-medium text-muted">{label}</dt>
    <dd className="mt-1">{children}</dd>
  </div>
);

export default function Issues({ rows }: { rows: Issue[] }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ issue: Issue; release: boolean } | null>(null);
  const [pending, start] = useTransition();
  const { shown, pager } = usePages(rows);
  if (!rows.length) {
    return (
      <div className="-mx-8 flex flex-col items-center border-t border-studio-border py-24 text-center">
        <Icon name="claims" size={96} className="text-muted" />
        <p className="mt-6 text-base">No claim issues</p>
        <p className="mt-1 max-w-[420px] text-sm text-muted">When someone disputes or appeals one of your copyright claims, it shows up here.</p>
      </div>
    );
  }
  const confirm = () =>
    start(async () => {
      const { issue, release } = asking!;
      const { error } = await (release ? releaseClaim(issue.id) : reinstateClaim(issue.id));
      toast(error ?? (release ? "Claim released" : "Claim reinstated"));
      setAsking(null);
      router.refresh();
    });
  return (
    <>
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">Claimed video</th>
              <th className="w-[150px] pl-4 font-medium">Issue type</th>
              <th className="w-[220px] pl-4 font-medium">Reason</th>
              <th className="w-[140px] pl-4 font-medium">Expires</th>
              <th className="w-20 pr-8" />
            </tr>
          </thead>
          <tbody>
            {shown.map((issue) => {
              const expanded = open === issue.id;
              const { dispute, video } = issue;
              return (
                <Fragment key={issue.id}>
                  <tr onClick={() => setOpen(expanded ? null : issue.id)} className={`h-[86px] cursor-pointer hover:bg-chip/50 ${expanded ? "" : "border-b border-studio-border"}`}>
                    <td className="py-2 pl-8">
                      <VideoCell title={video.title} by={issue.channel.name} thumbnail={video.thumbnail} duration={video.duration} />
                    </td>
                    <td className="pl-4">{issue.appeal ? "Appealed claim" : "Disputed claim"}</td>
                    <td className="pl-4">{REASONS[dispute.reason][0]}</td>
                    <td className="pl-4">{issue.due && formatDate(issue.due)}</td>
                    <td className="pr-8 text-right">
                      <button type="button" aria-label={expanded ? "Collapse" : "Expand"} aria-expanded={expanded} className="inline-flex size-10 items-center justify-center rounded-full hover:bg-hover">
                        <Icon name={expanded ? "chevronUp" : "chevronDown"} />
                      </button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="border-b border-studio-border">
                      <td colSpan={5} className="px-8 pt-2 pb-6">
                        <dl className="grid grid-cols-3 gap-6">
                          <Fact label="Your content">{issue.title}</Fact>
                          <Fact label="Content found during">{`${formatDuration(issue.start)} – ${formatDuration(issue.end)}`}</Fact>
                          <Fact label="Policy">{issue.policy === "block" ? "Block" : "Monetize"}</Fact>
                        </dl>
                        <div className="mt-5 rounded-lg bg-chip p-4">
                          <p className="font-medium">{REASONS[dispute.reason][1]}</p>
                          <p className="mt-2 leading-5 whitespace-pre-line">{dispute.text}</p>
                          <p className="mt-2 text-muted">{`Signed by ${dispute.signature}`}</p>
                        </div>
                        {canEdit && (
                          <div className="mt-5 flex gap-2">
                            <button type="button" onClick={() => setAsking({ issue, release: true })} className={secondary}>
                              Release claim
                            </button>
                            {!issue.appeal && (
                              <button type="button" onClick={() => setAsking({ issue, release: false })} className={secondary}>
                                Reinstate claim
                              </button>
                            )}
                            <Link href={`/studio/copyright/new?claim=${issue.id}`} className={secondary}>
                              {issue.appeal ? "Reject appeal" : "Takedown claimed video"}
                            </Link>
                          </div>
                        )}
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
          title={asking.release ? "Release claim?" : "Reinstate claim?"}
          width={480}
          onClose={() => setAsking(null)}
          actions={
            <>
              <button type="button" onClick={() => setAsking(null)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={confirm} className={primary}>
                {asking.release ? "Release" : "Reinstate"}
              </button>
            </>
          }
        >
          <p className="text-sm">
            {asking.release ? "The claim is removed from the video. You can't make it active again." : `The claim stays on the video. ${asking.issue.channel.name} may appeal your decision.`}
          </p>
        </StudioDialog>
      )}
    </>
  );
}
