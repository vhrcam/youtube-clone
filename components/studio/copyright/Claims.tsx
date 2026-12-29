"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { cancelCounter } from "@/lib/actions/copyright";
import type { Claim } from "@/lib/copyright";
import { type Address, WORKS } from "@/lib/copyrightTypes";
import { formatDate } from "@/lib/format";
import { Only } from "../Access";
import ActionMenu from "../ActionMenu";
import { Mark } from "../Notices";
import StudioDialog from "../StudioDialog";
import { card, secondary } from "../styles";
import { DeleteVideos, useCanDelete } from "../VideoOptions";
import CounterDialog from "./CounterDialog";
import { appears } from "./Requests";

type Letter = { id: string; text: string; at: number; from: string };
type Video = React.ComponentProps<typeof DeleteVideos>["videos"][number];

function status(c: Claim): [string, string] {
  if (c.status === "scheduled") return ["Removal scheduled", `Delete the video by ${formatDate(c.removalAt)} to avoid a copyright strike.`];
  if (c.status === "removed") return ["Video removed", formatDate(c.removalAt)];
  if (c.status === "countered") return ["Counter notification submitted", `${c.owner} has until ${formatDate(c.counter!.due)} to respond.`];
  return [c.status === "retracted" ? "Claim retracted" : "Video reinstated", "This claim doesn't affect your video or channel."];
}

const Impact = ({ label, tone, children }: { label: string; tone: React.ComponentProps<typeof Mark>["tone"]; children: React.ReactNode }) => (
  <div className="flex items-start gap-3 py-3 text-sm">
    <Mark tone={tone} />
    <div>
      <p className="font-medium">{label}</p>
      <p className="mt-0.5 text-muted">{children}</p>
    </div>
  </div>
);

export default function Claims({ video, blocked, claims, letters, contact }: { video: Video; blocked: string | null; claims: Claim[]; letters: Letter[]; contact: Address }) {
  const router = useRouter();
  const canDelete = useCanDelete()(video);
  const [open, setOpen] = useState<{ what: "contact" | "counter"; claim: Claim } | { what: "delete" } | null>(null);
  const close = () => setOpen(null);
  const live = claims.filter((c) => c.status === "scheduled" || c.status === "removed" || c.status === "countered");
  const struck = live.some((c) => c.status !== "scheduled");
  if (!claims.length && !letters.length && !blocked) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name="claims" size={96} className="text-muted" />
        <p className="mt-6 text-base">No claims on this video</p>
        <p className="mt-1 max-w-[420px] text-sm text-muted">If someone makes a copyright claim about this video, it shows up here.</p>
      </div>
    );
  }
  return (
    <div className="mt-6 max-w-[960px] space-y-6">
      {(live.length > 0 || blocked) && (
        <section className={`${card} px-6 pt-5 pb-3`}>
          <h2 className="text-lg leading-7 font-bold">Impact</h2>
          <div className="mt-2 divide-y divide-studio-border">
            <Impact label="Video" tone={blocked || struck ? "red" : "yellow"}>
              {blocked ? `This is a copy of a video that was removed for copyright. ${blocked} asked YouTube to prevent copies of it.` : struck ? "This video was removed and can't be watched on YouTube." : `This video will be removed on ${formatDate(Math.min(...live.map((c) => c.removalAt)))}.`}
            </Impact>
            <Impact label="Channel" tone={struck ? "red" : "gray"}>
              {struck ? "Your channel got a copyright strike." : blocked ? "Blocked copies don't add a copyright strike to your channel." : "Your channel gets a copyright strike if the video is removed."}
            </Impact>
          </div>
        </section>
      )}
      {claims.length > 0 && (
        <section className={`${card} overflow-hidden`}>
          <h2 className="px-6 pt-5 text-lg leading-7 font-bold">Content used</h2>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[800px] border-collapse text-left text-sm">
              <thead>
                <tr className="h-12 border-b border-studio-border text-xs text-muted">
                  <th className="pl-6 font-medium">Content</th>
                  <th className="w-[140px] pl-4 font-medium">Where it appears</th>
                  <th className="w-[240px] pl-4 font-medium">Status</th>
                  <th className="w-[168px] pr-6 pl-4" />
                </tr>
              </thead>
              <tbody>
                {claims.map((c) => {
                  const [state, note] = status(c);
                  return (
                    <tr key={c.id} className="border-b border-studio-border last:border-0">
                      <td className="py-4 pl-6">
                        <p className="font-medium">{c.work.title}</p>
                        <p className="mt-0.5 text-xs text-muted">{`${WORKS[c.work.type]} • Claimed by ${c.owner}`}</p>
                      </td>
                      <td className="pl-4">{appears(c.work)}</td>
                      <td className="py-4 pl-4">
                        {state}
                        <span className="block text-xs text-muted">{note}</span>
                      </td>
                      <td className="pr-6 pl-4 text-right">
                        {live.includes(c) && (
                          <Only>
                            <ActionMenu label="Take action" className={secondary}>
                              {c.status === "scheduled" && canDelete && <MenuItem onClick={() => setOpen({ what: "delete" })}>Delete video</MenuItem>}
                              {c.status === "removed" && <MenuItem onClick={() => setOpen({ what: "counter", claim: c })}>Submit a counter notification</MenuItem>}
                              <MenuItem onClick={() => setOpen({ what: "contact", claim: c })}>Contact claimant</MenuItem>
                              {c.status === "countered" && (
                                <MenuItem
                                  onClick={async () => {
                                    await cancelCounter(c.id);
                                    toast("Counter notification canceled");
                                    router.refresh();
                                  }}
                                >
                                  Cancel counter notification
                                </MenuItem>
                              )}
                            </ActionMenu>
                          </Only>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {letters.length > 0 && (
        <section className={`${card} px-6 pt-5 pb-2`}>
          <h2 className="text-lg leading-7 font-bold">Messages</h2>
          <ul className="divide-y divide-studio-border text-sm">
            {letters.map((l) => (
              <li key={l.id} className="py-4">
                <p className="font-medium">{l.from}</p>
                <p className="text-xs text-muted">{formatDate(l.at)}</p>
                <p className="mt-2 leading-5 whitespace-pre-line">{l.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {open?.what === "contact" && (
        <StudioDialog title="Contact claimant" width={480} onClose={close}>
          <p className="text-sm">{`You can ask ${open.claim.owner} to retract the claim. If they do, ${open.claim.status === "scheduled" ? "the video stays up" : "the video goes back up and the strike is cleared"}.`}</p>
          <dl className="mt-4 rounded-lg bg-chip p-4 text-sm">
            <dt className="text-xs text-muted">Email</dt>
            <dd className="mt-0.5">
              <a href={`mailto:${open.claim.email}`} className="text-blue hover:underline">
                {open.claim.email}
              </a>
            </dd>
          </dl>
        </StudioDialog>
      )}
      {open?.what === "counter" && <CounterDialog claim={open.claim} title={video.title} contact={contact} onClose={close} />}
      {open?.what === "delete" && <DeleteVideos videos={[video]} onClose={close} onDeleted={() => router.push("/studio/content")} />}
    </div>
  );
}
