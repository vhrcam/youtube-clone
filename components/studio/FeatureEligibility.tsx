"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { openArticle } from "@/components/shell/HelpPanel";
import { loadStanding } from "@/lib/actions/features";
import type { Level } from "@/lib/featureTypes";
import type { Standing } from "@/lib/features";
import { useCan, useLevel } from "./Access";
import type { FeatureSpot } from "./events";
import Hint, { LearnMore } from "./Hint";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";

const TIERS: { level: Level; short: string; text: string; list: string[] }[] = [
  {
    level: "standard",
    short: "Upload videos, create playlists and add collaborators and new videos to playlists",
    text: "Start building your channel with a basic set of",
    list: ["Video and Shorts uploads", "Playlists", "Collaborators on playlists"],
  },
  {
    level: "intermediate",
    short: "Videos over 15 minutes, custom thumbnails, and live streaming",
    text: "Find new ways to engage your audience and build your personal brand with a wider set of",
    list: ["Videos longer than 15 minutes", "Custom thumbnails", "Live streaming"],
  },
  {
    level: "advanced",
    short: "Increased daily video uploads and live streams, and eligibility to apply for monetization",
    text: "Grow your channel further with the full set of",
    list: ["Increased daily video uploads and live streams", "Eligibility to apply for monetization", "Pinned comments, chapters and clickable links"],
  },
];

const titled = (level: Level) => `${level[0].toUpperCase()}${level.slice(1)} features`;

function Requirements({ level, standing: { phone, history }, onAccess }: { level: Level; standing: Standing; onAccess: () => void }) {
  const owner = useCan("own");
  const list: { label: string; done: boolean; hint?: string }[] = {
    standard: [{ label: "No active Community Guidelines strikes", done: true }],
    intermediate: [
      { label: "Standard features enabled", done: true },
      { label: "Verify phone number", done: phone, hint: "We'll send a code to your phone by text or voice call. One phone number can verify up to 2 channels per year." },
    ],
    advanced: [
      { label: "Intermediate features enabled", done: phone },
      { label: "Build channel history", done: history, hint: "Your channel history is a record of your channel's activity, like video uploads, live streams and audience engagement." },
    ],
  }[level];
  return (
    <div className="w-[195px] shrink-0 max-sm:w-full">
      <h4 className="text-base leading-5 font-medium">Requirements</h4>
      {list.map(({ label, done, hint }, i) => (
        <div key={label}>
          {i > 0 && <p className="mt-4 mb-[22px] flex items-center gap-2 text-xs text-muted before:h-px before:flex-1 before:bg-studio-border after:h-px after:flex-1 after:bg-studio-border">AND</p>}
          <p className="mt-3 flex items-center gap-2">
            <span className="mr-0.5 flex w-5 shrink-0 justify-center">{done ? <Icon name="check" size={20} className="text-[#107516] dark:text-[#2ba640]" /> : <span className="size-1 rounded-full bg-text" />}</span>
            {label}
            {!done && hint && (
              <Hint about={label} article="features">
                {hint}
              </Hint>
            )}
          </p>
        </div>
      ))}
      {level === "intermediate" &&
        !phone &&
        (owner ? (
          <a href="/verify_phone_number" target="_blank" className={`${primary} mt-5 w-full`}>
            Verify phone number
          </a>
        ) : (
          <p className="mt-3 text-muted">Only the channel&apos;s owner can verify a phone number.</p>
        ))}
      {level === "advanced" && !(phone && history) && (
        <button type="button" disabled={!phone} onClick={onAccess} className={`${primary} mt-5 w-full`}>
          Access features
        </button>
      )}
    </div>
  );
}

export default function FeatureEligibility({ first }: { first?: FeatureSpot }) {
  const router = useRouter();
  const known = useLevel();
  const [standing, setStanding] = useState<Standing | null>(null);
  const [open, setOpen] = useState<FeatureSpot | null>(first ?? null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const load = () => loadStanding().then(setStanding, () => {});
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  useEffect(() => {
    if (standing && standing.level !== known) router.refresh();
  }, [standing, known, router]);

  if (!standing) return <p className="text-sm text-muted">Loading…</p>;
  const enabled = { standard: true, intermediate: standing.phone, advanced: standing.level === "advanced" };
  return (
    <div className="text-sm">
      <p className="ml-1 max-w-[596px]">
        You can manage your access to more features here. Intermediate and advanced features require additional verification which helps us keep the YouTube community safe for everyone. <LearnMore article="features" />
      </p>
      <div className="mt-2.5 -ml-2 max-w-[608px] space-y-5">
        {TIERS.map(({ level, short, text, list }, i) => {
          const shown = open === level;
          return (
            <section key={level} className="rounded-2xl border border-studio-border px-6">
              <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : level)} className="flex h-[60px] w-full items-center text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-base leading-[22px] font-medium">{`${i + 1}. ${titled(level)}`}</span>
                  <span className="block h-[22px] truncate leading-[22px] text-muted">{!shown && short}</span>
                </span>
                <span className={`mr-1 ml-1 shrink-0 rounded px-1.5 text-xs leading-5 font-medium ${enabled[level] ? "bg-[#e5f1e5] text-[#007600] dark:bg-[#0d3315] dark:text-[#a4ffa4]" : "bg-[#f0f0f0] text-[#606060] dark:bg-[#4d4d4d] dark:text-[#f1f1f1]"}`}>
                  {enabled[level] ? "Enabled" : "Eligible"}
                </span>
                <Icon name={shown ? "chevronUp" : "chevronDown"} className="shrink-0" />
              </button>
              {shown && (
                <div className="flex pr-[39px] pb-5 max-sm:flex-col max-sm:gap-5 max-sm:pr-0">
                  <div className="min-w-0 flex-1 pr-7">
                    <p className="text-muted">
                      {text}{" "}
                      <button type="button" onClick={() => openArticle("features")} className="text-blue hover:underline">
                        features
                      </button>
                      .
                    </p>
                    <ul className="mt-2.5 list-disc space-y-1.5 pl-8 font-medium">
                      {list.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="border-studio-border sm:border-l sm:pl-[17px]">
                    <Requirements level={level} standing={standing} onAccess={() => setAsking(true)} />
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {asking && (
        <StudioDialog
          title="Access advanced features"
          onClose={() => setAsking(false)}
          actions={
            <button type="button" onClick={() => setAsking(false)} className={secondary}>
              Close
            </button>
          }
        >
          <h3 className="text-base font-medium">Build channel history</h3>
          <p className="mt-1 text-muted">
            Keep publishing videos, Shorts and streams, and follow YouTube&apos;s Community Guidelines. You&apos;ll get access on your own once your channel has enough history. Most active channels already do.
          </p>
          <h3 className="mt-5 text-base font-medium">Use your ID or a video</h3>
          <p className="mt-1 text-muted">ID and video verification isn&apos;t available for your channel.</p>
        </StudioDialog>
      )}
    </div>
  );
}
