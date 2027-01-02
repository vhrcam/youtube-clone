"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { checkPodcastFeed, submitPodcastFeed } from "@/lib/actions/podcasts";
import { Box, Check, Field, Radio } from "../DetailsForm";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";

const TERMS = [
  "You own the podcast, or have the rights to upload every episode in the RSS feed.",
  "Each episode becomes a video with your podcast's picture, and YouTube keeps checking the feed for new ones.",
  "Episodes have to follow the Community Guidelines, and you're responsible for any music and clips in them.",
  "You can disconnect the RSS feed at any time. Episodes you already uploaded stay on your channel.",
];
const STEPS = [
  "Enter your RSS feed URL and choose which episodes to upload.",
  "YouTube creates a private podcast and uploads the episodes as videos.",
  "When they're ready, publish the podcast from the Podcasts tab. New episodes are added when your feed updates.",
];
const PICKS = [
  ["all", "All existing episodes"],
  ["since", "Episodes published since a specific date"],
  ["future", "Only future episodes"],
] as const;
const AT_ONCE = 10;

const count = (n: number) => `${n} episode${n === 1 ? "" : "s"}`;

type Found = { title: string; image: string | null; dates: number[] };

export default function FeedDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [url, setUrl] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<(typeof PICKS)[number][0]>("all");
  const [day, setDay] = useState("");
  const [paid, setPaid] = useState(false);
  const [pending, start] = useTransition();

  const from = pick === "since" && day ? new Date(`${day}T00:00`).getTime() : 0;
  const chosen = pick === "future" ? 0 : (found?.dates.filter((t) => t > from).length ?? 0);
  const ready = [agreed, true, url.trim() !== "", pick !== "since" || day !== "", true][step];

  const next = () => {
    if (step === 2)
      return start(async () => {
        setError(null);
        const result = await checkPodcastFeed(url).catch(() => ({ error: "Something went wrong" }));
        if ("error" in result) return setError(result.error);
        setFound(result);
        setStep(3);
      });
    if (step < 4) return setStep(step + 1);
    start(async () => {
      const result = await submitPodcastFeed(url, pick === "future" ? Date.now() : from, paid).catch(() => ({ error: "Something went wrong" }));
      if ("error" in result) return toast(result.error);
      toast(result.episodes ? `Uploading ${count(result.episodes)} from ${result.title}` : `${result.title} is connected`);
      onClose();
      router.push("/studio/content?tab=podcasts");
    });
  };

  return (
    <StudioDialog
      title="Submit RSS feed"
      width={640}
      scroll
      onClose={() => !pending && onClose()}
      actions={
        <>
          <button type="button" disabled={pending} onClick={step ? () => setStep(step - 1) : onClose} className={secondary}>
            {step ? "Back" : "Cancel"}
          </button>
          <button type="button" disabled={!ready || pending} onClick={next} className={primary}>
            {step === 4 ? "Save" : pending ? "Checking feed…" : "Next"}
          </button>
        </>
      }
    >
      {step === 0 && (
        <>
          <p className="mb-3 text-base font-medium">RSS Ingestion Tool Terms of Service</p>
          <ul className="mb-5 list-disc space-y-2 pl-5 text-sm text-muted">
            {TERMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <Check checked={agreed} onChange={setAgreed} label="I accept the RSS Ingestion Tool Terms of Service" />
        </>
      )}
      {step === 1 && (
        <>
          <p className="mb-3 text-base font-medium">How it works</p>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
            {STEPS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        </>
      )}
      {step === 2 && (
        <Box label="RSS feed URL" error={error} action={error && <span className="text-[#cc0000] dark:text-[#ff4e45]">{error}</span>}>
          <input
            autoFocus
            aria-label="RSS feed URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ready && !pending && next()}
            placeholder="https://example.com/podcast.rss"
            className="mt-1 w-full bg-transparent text-base outline-none placeholder:text-muted"
          />
        </Box>
      )}
      {step === 3 && (
        <Field title="Which episodes do you want to upload?" text={`${AT_ONCE} episodes can be uploaded at once, starting with the newest.`}>
          {PICKS.map(([key, label]) => (
            <Fragment key={key}>
              <Radio checked={pick === key} onChange={() => setPick(key)} label={label} />
              {key === "since" && pick === key && (
                <input type="date" aria-label="Date" value={day} max={new Date().toLocaleDateString("en-CA")} onChange={(e) => setDay(e.target.value)} className={`${input} my-2 ml-9 h-10 px-3 text-sm`} />
              )}
            </Fragment>
          ))}
          <div className="mt-4 border-t border-studio-border pt-1">
            <Check checked={paid} onChange={setPaid} label="Most of the episodes from the RSS feed contain branded content" />
          </div>
        </Field>
      )}
      {step === 4 && found && (
        <div className="flex gap-6 max-sm:flex-col">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {found.image && <img src={found.image} alt="" className="size-40 shrink-0 rounded-lg object-cover" />}
          <div className="min-w-0">
            <p className="text-base font-medium">{found.title}</p>
            <p className="mt-1 text-sm text-muted">{chosen ? `${count(Math.min(chosen, AT_ONCE))} to upload` : "New episodes only"}</p>
            <p className="mt-4 text-sm font-medium">Visibility: Private</p>
            <p className="mt-1 text-sm text-muted">Only you can see your podcast and its episodes until you publish them. After that, new episodes are public. You can change this on the podcast&apos;s Details page.</p>
          </div>
        </div>
      )}
    </StudioDialog>
  );
}
