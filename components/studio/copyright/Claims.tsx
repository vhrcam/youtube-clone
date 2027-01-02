"use client";

import { useRouter } from "next/navigation";
import { Fragment, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { toast } from "@/components/Toast";
import type { loadClaims } from "@/lib/actions/claims";
import { cancelCounter } from "@/lib/actions/copyright";
import type { Claim } from "@/lib/copyright";
import { type ContentClaim, WORKS } from "@/lib/copyrightTypes";
import { formatDate, formatDuration } from "@/lib/format";
import { Only } from "../Access";
import ActionMenu from "../ActionMenu";
import { FilmIcon, NoteIcon } from "../editor/icons";
import { LearnMore } from "../Hint";
import PreviewPlayer, { type Preview } from "../PreviewPlayer";
import StudioDialog from "../StudioDialog";
import { card, secondary } from "../styles";
import { DeleteVideos, useCanDelete } from "../VideoOptions";
import { VISIBILITY } from "../VisibilityPick";
import { actionsFor, DisputeDialog, SelectAction } from "./ClaimActions";
import CounterDialog from "./CounterDialog";
import { appears } from "./Requests";

export type ClaimsData = NonNullable<Awaited<ReturnType<typeof loadClaims>>>;
type Tone = "red" | "yellow" | "green" | "plain";
type Open = { what: "contact" | "counter"; claim: Claim } | { what: "action" | "dispute" | "appeal"; content: ContentClaim } | { what: "delete" } | null;

const COLORS: Record<Tone, string> = { red: "text-[#ba0c2f] dark:text-[#ff4e45]", yellow: "text-[#f9ab00]", green: "text-[#107516] dark:text-[#2ba640]", plain: "text-muted" };
const KINDS = { audio: "Audio", video: "Video", both: "Video and audio" };

const Dot = ({ tone }: { tone: Tone }) => <span className={`mt-1 size-3 shrink-0 rounded-full bg-current ${COLORS[tone]}`} />;

function Fact({ label, icon, tone, title, children }: { label: string; icon: React.ReactNode; tone: Tone; title: string; children?: React.ReactNode }) {
  return (
    <div className="border-studio-border px-6 py-5 not-first:border-l max-md:not-first:border-t max-md:not-first:border-l-0">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-3 flex items-center gap-2 text-xl leading-7">
        <span className={COLORS[tone]}>{icon}</span>
        {title}
      </p>
      <div className="mt-0.5 pl-8 text-xs leading-[18px] text-muted">{children}</div>
    </div>
  );
}

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="mt-1.5">{children}</dd>
  </div>
);

function effect(c: ContentClaim): [Tone, string, string] {
  const answer = c.due && formatDate(c.due);
  const note = {
    active: c.blocks ? "It can't be watched on YouTube" : "Ad revenue paid to copyright owner",
    disputed: `Dispute submitted. ${c.owner} has until ${answer} to respond.`,
    appealed: `Appeal submitted. ${c.owner} has until ${answer} to respond.`,
    reinstated: `${c.owner} rejected your dispute`,
    canceled: "Appeal canceled",
  }[c.status];
  return c.blocks ? ["red", "Video blocked", note] : ["yellow", "Video cannot be monetized", note];
}

function request(c: Claim): [Tone, string, string] {
  if (c.status === "scheduled") return ["yellow", "Removal scheduled", `Delete the video by ${formatDate(c.removalAt)} to avoid a copyright strike.`];
  if (c.status === "removed") return ["red", "Video removed", formatDate(c.removalAt)];
  if (c.status === "countered") return ["red", "Counter notification submitted", `${c.owner} has until ${formatDate(c.counter!.due)} to respond.`];
  return ["green", c.status === "retracted" ? "Claim retracted" : "Video reinstated", "This claim doesn't affect your video or channel."];
}

const Impact = ({ of: [tone, title, note] }: { of: [Tone, string, string] }) => (
  <span className="flex gap-2">
    <Dot tone={tone} />
    <span>
      {title}
      <span className="mt-0.5 block text-xs text-muted">{note}</span>
    </span>
  </span>
);

function Found({ claim: c, video, hls }: { claim: ContentClaim; video: ClaimsData["video"]; hls: string }) {
  const player = useRef<Preview>(null);
  return (
    <div className="grid gap-6 pt-1 pb-6 md:grid-cols-[320px_1fr_1fr]">
      <div className="overflow-hidden rounded-lg">
        <PreviewPlayer ref={player} src={hls} poster={video.thumbnail} duration={video.duration} mark={[c.start, c.end]} />
      </div>
      <dl className="space-y-4">
        <Detail label="Copyright owner's policy">{c.policy === "block" ? "Blocked in all countries/regions" : c.blocks ? "Monetized, but Shorts over 1 minute with a claim are blocked" : "Monetized in all countries/regions"}</Detail>
        <Detail label="Content found during">
          <button type="button" onClick={() => player.current?.seek(c.start)} className="text-blue hover:underline">
            {`${formatDuration(c.start)} – ${formatDuration(c.end)}`}
          </button>
        </Detail>
      </dl>
      <dl>
        <Detail label="Claimant">{c.owner}</Detail>
      </dl>
    </div>
  );
}

function Nothing() {
  return (
    <div className="flex flex-col items-center py-24 text-center">
      <Icon name="claims" size={96} className="text-muted" />
      <p className="mt-6 text-base">No claims on this video</p>
      <p className="mt-1 max-w-[420px] text-sm text-muted">If someone makes a copyright claim about this video, it shows up here.</p>
    </div>
  );
}

export default function Claims({ data, onChange }: { data: ClaimsData; onChange: () => void }) {
  const { video, draft, hls, editing, content, claims, letters, blocked, contact } = data;
  const router = useRouter();
  const canDelete = useCanDelete()(video);
  const [shown, setShown] = useState<string | null>(content[0]?.id ?? null);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const done = () => {
    close();
    onChange();
  };
  if (!content.length && !claims.length && !letters.length && !blocked) return <Nothing />;

  const live = claims.filter((c) => c.status === "scheduled" || c.status === "removed" || c.status === "countered");
  const struck = live.some((c) => c.status !== "scheduled");
  const coming = live.find((c) => c.status === "scheduled");
  const stopped = content.some((c) => c.blocks);
  const gone = Boolean(blocked) || struck;
  const earning = !content.length && !gone;
  const noStrike = "The Content ID claim on your video doesn't affect your channel. This is not a copyright strike.";
  const icon = (name: IconName) => <Icon name={name} />;
  const [visibleIcon, visibility] = VISIBILITY[draft ? "draft" : video.visibility] ?? VISIBILITY.private;

  return (
    <div className="max-w-[1040px] space-y-6">
      {(content.length > 0 || live.length > 0 || blocked) && (
        <section>
          <p className="text-sm">{struck ? "This video was removed because of a copyright removal request." : content.length ? `${stopped ? "Video is blocked." : "Video cannot be monetized."} ${noStrike}` : ""}</p>
          <div className={`${card} mt-4 grid md:grid-cols-3`}>
            {struck ? (
              <Fact label="Channel impact" icon={icon("blocked")} tone="red" title="Copyright strike">
                Your channel got a copyright strike. <LearnMore article="strikes" />
              </Fact>
            ) : coming ? (
              <Fact label="Channel impact" icon={icon("alert")} tone="yellow" title="At risk">
                Your channel gets a copyright strike if the video is removed.
              </Fact>
            ) : (
              <Fact label="Channel impact" icon={icon("checkCircle")} tone="green" title="Not affected">
                {blocked ? "Blocked copies don't add a copyright strike to your channel." : noStrike}
              </Fact>
            )}
            {gone || stopped ? (
              <Fact label="Visibility" icon={icon("blocked")} tone="red" title={gone ? "Removed" : "Blocked"}>
                {blocked ? `This is a copy of a video that was removed for copyright. ${blocked} asked YouTube to prevent copies of it.` : "This video can't be watched on YouTube."}
              </Fact>
            ) : (
              <Fact label="Visibility" icon={icon(visibleIcon)} tone="plain" title={visibility}>
                {coming && `This video will be removed on ${formatDate(coming.removalAt)} unless you delete it first.`}
              </Fact>
            )}
            <Fact label="Monetization" icon={icon(earning ? "checkCircle" : "moneyOff")} tone={earning ? "green" : "red"} title={earning ? "Not affected" : "Ineligible"}>
              {!earning && (
                <>
                  Video cannot be monetized.
                  <br />
                  <LearnMore article="claims" />
                </>
              )}
            </Fact>
          </div>
        </section>
      )}
      {editing && <p className="rounded-lg bg-chip px-4 py-3 text-sm">Video editing is in progress. Any claim you fixed goes away when it&apos;s done.</p>}
      {content.length + claims.length > 0 && (
        <section>
          <p className="text-sm">The content identified in your video is listed below, along with details and actions.</p>
          <div className={`${card} mt-4 overflow-x-auto`}>
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className="h-12 border-b border-studio-border text-xs text-muted">
                  <th className="w-16" />
                  <th className="font-medium">Content used</th>
                  <th className="w-[140px] pl-4 font-medium">Claim type</th>
                  <th className="w-[300px] pl-4 font-medium">Impact on the video</th>
                  <th className="w-[160px] pr-6 pl-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="[&>tr]:align-top">
                {content.map((c) => {
                  const expanded = shown === c.id;
                  return (
                    <Fragment key={c.id}>
                      <tr className={expanded ? "" : "border-b border-studio-border last:border-0"}>
                        <td className="py-3 pl-3">
                          <button type="button" aria-label={expanded ? "Hide details" : "See details"} aria-expanded={expanded} onClick={() => setShown(expanded ? null : c.id)} className="grid size-10 place-items-center rounded-full hover:bg-hover">
                            <Icon name={expanded ? "chevronUp" : "chevronDown"} />
                          </button>
                        </td>
                        <td className="py-5">
                          <p className="font-medium">{c.title}</p>
                          <p className="mt-0.5 text-xs text-muted">{c.owner}</p>
                        </td>
                        <td className="py-5 pl-4">
                          <span title={KINDS[c.kind]} role="img" aria-label={KINDS[c.kind]} className="flex gap-1">
                            {c.kind !== "audio" && <FilmIcon />}
                            {c.kind !== "video" && <NoteIcon />}
                          </span>
                        </td>
                        <td className="py-5 pl-4">
                          <Impact of={effect(c)} />
                        </td>
                        <td className="py-3.5 pr-6 pl-4">
                          {!editing && actionsFor(c, video.duration).length > 0 && (
                            <Only>
                              <button type="button" onClick={() => setOpen({ what: "action", content: c })} className={secondary}>
                                Take action
                              </button>
                            </Only>
                          )}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="border-b border-studio-border last:border-0">
                          <td />
                          <td colSpan={4} className="pr-6">
                            <Found claim={c} video={video} hls={hls} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {claims.map((c) => (
                  <tr key={c.id} className="border-b border-studio-border last:border-0">
                    <td />
                    <td className="py-5">
                      <p className="font-medium">{c.work.title}</p>
                      <p className="mt-0.5 text-xs text-muted">{`${WORKS[c.work.type]} • ${appears(c.work)} • Claimed by ${c.owner}`}</p>
                    </td>
                    <td className="py-5 pl-4">Removal request</td>
                    <td className="py-5 pl-4">
                      <Impact of={request(c)} />
                    </td>
                    <td className="py-3.5 pr-6 pl-4">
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
                                  onChange();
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
                ))}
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
      {open?.what === "action" && <SelectAction claim={open.content} video={video} onPick={(what) => setOpen({ what, content: open.content })} onClose={close} onDone={done} />}
      {(open?.what === "dispute" || open?.what === "appeal") && <DisputeDialog claim={open.content} appealing={open.what === "appeal"} contact={contact} onClose={close} onDone={done} />}
      {open?.what === "counter" && <CounterDialog claim={open.claim} title={video.title} contact={contact} onClose={close} />}
      {open?.what === "delete" && <DeleteVideos videos={[video]} onClose={close} onDeleted={() => router.push("/studio/content")} />}
    </div>
  );
}
