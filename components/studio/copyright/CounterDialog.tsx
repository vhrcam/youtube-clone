"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { sendCounter } from "@/lib/actions/copyright";
import type { Claim } from "@/lib/copyright";
import { type Address, addressDone, JURISDICTION, MISTAKE, sameName } from "@/lib/copyrightTypes";
import { regionsByName } from "@/lib/regions";
import { Box, Check } from "../DetailsForm";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import AddressFields, { Line } from "./AddressFields";

const STEPS = ["Requirements", "Contact info", "Your reason", "Videos"];

export default function CounterDialog({ claim, title, contact, onClose }: { claim: Claim; title: string; contact: Address; onClose: () => void }) {
  const router = useRouter();
  const [countries] = useState(regionsByName);
  const [step, setStep] = useState(0);
  const [read, setRead] = useState(false);
  const [address, setAddress] = useState(contact);
  const [reason, setReason] = useState("");
  const [agreed, setAgreed] = useState([false, false]);
  const [signature, setSignature] = useState("");
  const [more, setMore] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const last = claim.others.length ? 3 : 2;
  const done = [read, addressDone(address), reason.trim() && agreed.every(Boolean) && sameName(signature, address.name), true][step];
  const next = () => {
    if (step < last) return setStep(step + 1);
    start(async () => {
      const { error } = await sendCounter([claim.id, ...more], { ...address, reason, agreed: agreed.every(Boolean), signature });
      if (error) return toast(error);
      toast("Counter notification submitted");
      onClose();
      router.refresh();
    });
  };
  return (
    <StudioDialog
      title="Submit a counter notification"
      width={680}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={step ? () => setStep(step - 1) : onClose} className={secondary}>
            {step ? "Back" : "Cancel"}
          </button>
          <button type="button" disabled={!done || pending} onClick={next} className={primary}>
            {step === last ? "Submit" : "Continue"}
          </button>
        </>
      }
    >
      <h3 className="mb-3 text-base font-medium">{STEPS[step]}</h3>
      {step === 0 && (
        <div className="text-sm leading-5">
          <p>A counter notification is a legal request to put back a video that was removed for copyright. Only submit one if:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>The video was removed by mistake or because it was misidentified, or</li>
            <li>A copyright exception like fair use applies to it.</li>
          </ul>
          <p className="mt-3">{`Everything you enter, including your contact info, is shared with ${claim.owner}. They have 10 business days to respond with evidence of legal action. If they don't, the video goes back up.`}</p>
          <Check checked={read} onChange={setRead} label="I've read and understand the requirements" />
        </div>
      )}
      {step === 1 && <AddressFields value={address} countries={countries} onChange={setAddress} />}
      {step === 2 && (
        <>
          <Box label="Why was the video removed by mistake? (required)" count={reason.length} max={2000}>
            <textarea aria-label="Why was the video removed by mistake? (required)" value={reason} rows={5} maxLength={2000} onChange={(e) => setReason(e.target.value)} className="mt-1 block w-full resize-none bg-transparent text-base leading-[22px] outline-none" />
          </Box>
          {[JURISDICTION, MISTAKE].map((text, i) => (
            <Check key={text} checked={agreed[i]} onChange={(on) => setAgreed(agreed.map((v, x) => (x === i ? on : v)))} label={text} />
          ))}
          <Line label="Signature (required)" placeholder="Type your full legal name" value={signature} onChange={setSignature} className="mt-5 max-w-[400px]" />
        </>
      )}
      {step === 3 && (
        <>
          <p className="text-sm text-muted">Select other videos from the same removal request that were also removed by mistake.</p>
          <label className="mt-3 flex items-start gap-3 text-sm">
            <input type="checkbox" checked disabled className="mt-px size-[18px] shrink-0 accent-text" />
            {title}
          </label>
          {claim.others.map((o) => (
            <Check key={o.id} checked={more.includes(o.id)} onChange={(on) => setMore(on ? [...more, o.id] : more.filter((x) => x !== o.id))} label={o.title} />
          ))}
        </>
      )}
    </StudioDialog>
  );
}
