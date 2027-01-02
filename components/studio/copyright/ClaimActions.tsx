"use client";

import { type ReactNode, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { cancelAppeal, sendDispute } from "@/lib/actions/claims";
import { type Address, addressDone, type ContentClaim, type Dispute, FRAUD, IN_ERROR, isFullName, REASONS, sameName } from "@/lib/copyrightTypes";
import { regionsByName } from "@/lib/regions";
import { Box, Check, Radio } from "../DetailsForm";
import { EraseSongIcon, ReplaceSongIcon, ScissorsIcon } from "../editor/icons";
import { LearnMore } from "../Hint";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { useGate } from "../useGate";
import AddressFields, { Line } from "./AddressFields";

const LONGEST = 2000;

const ACTIONS = {
  trim: ["Trim out segment", "Cut out both video and audio of the claimed segments to resolve the claim", <ScissorsIcon key="trim" />],
  replace: ["Replace song", "Pick an audio from the YouTube Audio Library to replace the claimed audio and resolve the claim", <ReplaceSongIcon key="replace" />],
  erase: ["Erase song", "Mute all audio of the claimed segments to resolve the claim", <EraseSongIcon key="erase" />],
  dispute: [
    "Dispute",
    "Dispute a claim if you have the necessary rights to the content, or other valid reasons. It takes up to 30 days for a final resolution from the claimant. Your channel won't receive a strike if your dispute gets rejected.",
    <Icon key="dispute" name="flag" />,
  ],
  appeal: ["Appeal", "Appeal if you're still confident that you have the necessary rights to the content. The claimant has 7 days to respond. If they reject your appeal, they can ask YouTube to remove your video, and your channel gets a copyright strike.", <Icon key="appeal" name="flag" />],
  cancel: ["Cancel appeal", "The claim stays on your video, and you can't appeal it again", <Icon key="cancel" name="close" />],
} satisfies Record<string, [string, string, ReactNode]>;
type Action = keyof typeof ACTIONS;

export function actionsFor(c: ContentClaim, duration: number): Action[] {
  const fixes: Action[] = [...(duration - (c.end - c.start) >= 1 ? (["trim"] as const) : []), ...(c.kind === "audio" ? (["replace", "erase"] as const) : [])];
  const answer = { active: "dispute", reinstated: "appeal", appealed: "cancel", disputed: null, canceled: null } as const;
  return [...fixes, ...(answer[c.status] ? [answer[c.status]!] : [])];
}

export function SelectAction({ claim, video, onPick, onClose, onDone }: { claim: ContentClaim; video: { id: string; duration: number }; onPick: (action: "dispute" | "appeal") => void; onClose: () => void; onDone: () => void }) {
  const allowed = useGate("appeals");
  const [picked, setPicked] = useState<Action | null>(null);
  const [pending, start] = useTransition();
  const next = () => {
    if (picked === "dispute" || (picked === "appeal" && allowed())) return onPick(picked);
    if (picked === "appeal") return onClose();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load also closes the upload window
    if (picked !== "cancel") return location.assign(`/studio/video/${video.id}/editor?claim=${claim.id}&fix=${picked}`);
    start(async () => {
      const { error } = await cancelAppeal(claim.id);
      toast(error ?? "Appeal canceled");
      onDone();
    });
  };
  return (
    <StudioDialog
      over={`Content used: ${claim.title}`}
      title="Select action"
      width={770}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!picked || pending} onClick={next} className={primary}>
            Continue
          </button>
        </>
      }
    >
      <div role="radiogroup" aria-label="Select action" className="space-y-4 py-2">
        {actionsFor(claim, video.duration).map((key) => {
          const [name, text, icon] = ACTIONS[key];
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={picked === key}
              onClick={() => setPicked(key)}
              className={`flex w-full gap-3 rounded-lg border px-5 py-5 text-left text-sm hover:bg-hover ${picked === key ? "border-text bg-chip" : "border-studio-border"}`}
            >
              <span className="shrink-0">{icon}</span>
              <span>
                <span className="block text-base font-medium">{name}</span>
                <span className="mt-1 block leading-5 text-muted">{text}</span>
              </span>
            </button>
          );
        })}
      </div>
    </StudioDialog>
  );
}

export function DisputeDialog({ claim, appealing, contact, onClose, onDone }: { claim: ContentClaim; appealing: boolean; contact: Address; onClose: () => void; onDone: () => void }) {
  const allowed = useGate("appeals");
  const [countries] = useState(regionsByName);
  const [step, setStep] = useState(0);
  const [fast, setFast] = useState(appealing);
  const [reason, setReason] = useState<Dispute["reason"] | null>(null);
  const [address, setAddress] = useState(contact);
  const [text, setText] = useState("");
  const [agreed, setAgreed] = useState([false, false]);
  const [signature, setSignature] = useState("");
  const [pending, start] = useTransition();
  const steps = [...(claim.blocks && !appealing ? ["Options"] : []), "Reason", ...(fast ? ["Contact info"] : []), "Details"];
  const current = steps[step];
  const signed = fast ? sameName(signature, address.name) : isFullName(signature);
  const done = { Options: true, Reason: reason !== null, "Contact info": addressDone(address), Details: Boolean(text.trim()) && agreed.every(Boolean) && signed }[current];
  const last = step === steps.length - 1;
  const next = () => {
    if (current === "Options" && fast && !allowed()) return onClose();
    if (!last) return setStep(step + 1);
    start(async () => {
      const { error } = await sendDispute(claim.id, { reason: reason!, text, signature, contact: fast ? address : null, agreed: agreed.every(Boolean) });
      if (error) return toast(error);
      toast(fast ? "Appeal submitted" : "Dispute submitted");
      onDone();
    });
  };
  return (
    <StudioDialog
      over={`Content used: ${claim.title}`}
      title={appealing ? "Appeal claim" : "Dispute claim"}
      width={680}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={step ? () => setStep(step - 1) : onClose} className={secondary}>
            {step ? "Back" : "Cancel"}
          </button>
          <button type="button" disabled={!done || pending} onClick={next} className={primary}>
            {last ? "Submit" : "Continue"}
          </button>
        </>
      }
    >
      <h3 className="text-xl font-medium">{current}</h3>
      {current === "Options" && (
        <div className="mt-3 space-y-3">
          <Radio checked={!fast} onChange={() => setFast(false)} label={<b className="font-medium">Dispute</b>} help={`${claim.owner} has 30 days to respond. If they reject your dispute, you can appeal.`} />
          <Radio
            checked={fast}
            onChange={() => setFast(true)}
            label={<b className="font-medium">Escalate to Appeal</b>}
            help={`Skip the dispute and start with an appeal. ${claim.owner} has 7 days to respond. If they reject your appeal, they can ask YouTube to remove your video, and your channel gets a copyright strike.`}
          />
        </div>
      )}
      {current === "Reason" && (
        <>
          <p className="mt-1 text-base">Select the main reason you&apos;re disputing this claim</p>
          <div className="mt-4 space-y-4">
            {(Object.entries(REASONS) as [Dispute["reason"], (typeof REASONS)[Dispute["reason"]]][]).map(([key, [name, help]]) => (
              <Radio key={key} checked={reason === key} onChange={() => setReason(key)} label={<b className="font-medium">{name}</b>} help={help} />
            ))}
          </div>
        </>
      )}
      {current === "Contact info" && (
        <>
          <p className="mt-1 mb-4 text-sm text-muted">{`We share this with ${claim.owner} if they ask YouTube to remove your video.`}</p>
          <AddressFields value={address} countries={countries} onChange={setAddress} />
        </>
      )}
      {current === "Details" && (
        <>
          <p className="mt-1 mb-4 text-sm text-muted">
            {`Explain in your own words why ${claim.owner} should release the claim. They'll see what you write.`} <LearnMore article="claims" />
          </p>
          <Box label="Explanation (required)" count={text.length} max={LONGEST}>
            <textarea aria-label="Explanation (required)" value={text} rows={5} maxLength={LONGEST} onChange={(e) => setText(e.target.value)} className="mt-1 block w-full resize-none bg-transparent text-base outline-none" />
          </Box>
          {[IN_ERROR, FRAUD].map((label, i) => (
            <Check key={label} checked={agreed[i]} onChange={(on) => setAgreed(agreed.map((v, x) => (x === i ? on : v)))} label={label} />
          ))}
          <Line label="Signature (required)" placeholder="Type your full legal name" value={signature} onChange={setSignature} className="mt-5 max-w-[400px]" />
        </>
      )}
    </StudioDialog>
  );
}
