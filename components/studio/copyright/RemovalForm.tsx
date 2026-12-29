"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { requestRemoval } from "@/lib/actions/copyright";
import type { PickVideo } from "@/lib/actions/endscreens";
import { ACCURATE, addressDone, type Contact, GOOD_FAITH, MATCH_LIMIT, MISUSE, type Reported, sameName } from "@/lib/copyrightTypes";
import type { regionsByName } from "@/lib/regions";
import { Check, Radio } from "../DetailsForm";
import { card, primary, secondary } from "../styles";
import AddressFields, { Line } from "./AddressFields";
import AddVideo from "./AddVideo";
import { appears } from "./Requests";
import VideoCell from "./VideoCell";

const STATEMENTS = [GOOD_FAITH, ACCURATE, MISUSE];
const round = "flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover";

function Section({ n, title, text, children }: { n: number; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className={`${card} p-6`}>
      <h2 className="text-lg leading-7 font-bold">{`${n}. ${title}`}</h2>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function RemovalForm({ initial, own, known, countries }: { initial: Reported[]; own: PickVideo[]; known: Contact; countries: ReturnType<typeof regionsByName> }) {
  const router = useRouter();
  const [videos, setVideos] = useState(initial);
  const [editing, setEditing] = useState<number | null>(null);
  const [contact, setContact] = useState(known);
  const [timing, setTiming] = useState<"now" | "notice">("now");
  const [prevent, setPrevent] = useState(false);
  const [agreed, setAgreed] = useState<number[]>([]);
  const [signature, setSignature] = useState("");
  const [pending, start] = useTransition();
  const ready = videos.length > 0 && contact.owner.trim() && addressDone(contact) && agreed.length === STATEMENTS.length && sameName(signature, contact.name);
  const submit = () =>
    start(async () => {
      const result = await requestRemoval({ videos: videos.map(({ id, work, originalId }) => ({ id, work, originalId })), contact, timing, prevent, agreed: agreed.length === STATEMENTS.length, signature });
      if ("error" in result) return toast(result.error!);
      toast(result.sent === 1 ? "Removal request submitted" : `${result.sent} removal requests submitted`);
      router.push("/studio/copyright?list=requests");
      router.refresh();
    });
  return (
    <div className="mt-6 max-w-[840px] space-y-6">
      <Section n={1} title="Videos reported for removal" text="Before you submit, consider whether fair use or a similar copyright exception applies to each video.">
        <ul className="divide-y divide-studio-border">
          {videos.map((v, i) => (
            <li key={v.id} className="flex items-center gap-2 py-3">
              <div className="min-w-0 flex-1">
                <VideoCell title={v.title} by={v.channel} thumbnail={v.thumbnail} duration={v.duration}>
                  <p className="mt-1 truncate text-xs text-muted">{`${v.work.title} • ${appears(v.work)}`}</p>
                </VideoCell>
              </div>
              <button type="button" aria-label="Edit" title="Edit" onClick={() => setEditing(i)} className={round}>
                <Icon name="edit" />
              </button>
              <button type="button" aria-label="Remove" title="Remove" onClick={() => setVideos(videos.filter((x) => x !== v))} className={round}>
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
        {videos.length < MATCH_LIMIT && (
          <button type="button" onClick={() => setEditing(-1)} className={`${secondary} ${videos.length ? "mt-3" : ""}`}>
            Add video
          </button>
        )}
      </Section>
      <Section n={2} title="Your contact info" text="Use your full legal name, not a company or channel name. Only the copyright owner's name is shown on YouTube.">
        <div className="space-y-4">
          <Line label="Copyright owner name (required)" value={contact.owner} onChange={(owner) => setContact({ ...contact, owner })} />
          <AddressFields value={contact} countries={countries} onChange={setContact} />
        </div>
      </Section>
      <Section n={3} title="Removal options">
        <Radio checked={timing === "now"} onChange={() => setTiming("now")} label="Standard" help="The video is removed as soon as your request is approved, and the uploader gets a copyright strike." />
        <Radio checked={timing === "notice"} onChange={() => setTiming("notice")} label="Scheduled" help="The uploader has 7 days to delete the video and avoid a copyright strike. After that, it's removed." />
        <Check checked={prevent} onChange={setPrevent} label="Prevent future copies of this content from appearing on YouTube." help="YouTube blocks new uploads that are copies of the removed video and shows you potential matches. You can't add this after you submit." />
      </Section>
      <Section n={4} title="Legal agreements">
        {STATEMENTS.map((text, i) => (
          <Check key={text} checked={agreed.includes(i)} onChange={(on) => setAgreed(on ? [...agreed, i] : agreed.filter((x) => x !== i))} label={text} />
        ))}
        <Line label="Signature (required)" placeholder="Type your full legal name" value={signature} onChange={setSignature} className="mt-5 max-w-[400px]" />
      </Section>
      <div className="flex justify-end gap-2">
        <Link href="/studio/copyright" className={secondary}>
          Cancel
        </Link>
        <button type="button" disabled={!ready || pending} onClick={submit} className={primary}>
          Submit
        </button>
      </div>
      {editing !== null && (
        <AddVideo
          video={videos[editing] ?? null}
          videos={own}
          onClose={() => setEditing(null)}
          onSave={(video) => {
            setVideos([...videos.filter((v, i) => i !== editing && v.id !== video.id), video]);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
