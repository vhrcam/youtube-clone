"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import { saveVideoAds } from "@/lib/actions/monetization";
import { type Details, type loadDraft, reuseDetails, saveDetails, uploadThumbnail } from "@/lib/actions/studio";
import type { ClaimState } from "@/lib/copyrightTypes";
import { needs, TOO_LONG } from "@/lib/featureTypes";
import { languageName } from "@/lib/languages";
import DetailsForm from "./DetailsForm";
import { useEditorOptions, VideoPicker } from "./EditorParts";
import { VideoLink } from "./EditVideo";
import { LearnMore } from "./Hint";
import { ClaimsDialog } from "./copyright/ClaimsView";
import { AdsPick, MidRolls, RatingForm, RatingResult } from "./Monetization";
import PreviewPlayer from "./PreviewPlayer";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";
import UploadElements from "./UploadElements";
import { useUploads } from "./uploads";
import VisibilityPick from "./VisibilityPick";

type Draft = NonNullable<Awaited<ReturnType<typeof loadDraft>>>;
type Status = { status: string; error: string | null; checked: boolean; copyright: ClaimState; progress: number; duration: number; isShort: boolean; preview: string; thumbnails: { key: string; url: string }[] };

const STEPS = ["Details", "Video elements", "Checks", "Visibility"];
const PARTNER_STEPS = ["Details", "Monetization", "Ad suitability", "Video elements", "Checks", "Visibility"];

function Stepper({ steps, skip, step, ready, bad, onStep }: { steps: string[]; skip: string | null; step: number; ready: boolean; bad: boolean; onStep: (n: number) => void }) {
  return (
    <ol className="grid shrink-0 auto-cols-fr grid-flow-col border-b border-studio-border px-4 pt-3 pb-2 sm:px-10">
      {steps.map((s, i) => (
        <li key={s} className="relative">
          {i > 0 && <span className={`absolute right-1/2 bottom-[8.5px] h-px w-full ${i <= step ? "bg-text" : "bg-studio-border"}`} />}
          <button type="button" disabled={s === skip || (!ready && i > step)} aria-current={i === step ? "step" : undefined} onClick={() => onStep(i)} className="relative flex w-full flex-col items-center gap-1.5 text-xs sm:text-sm">
            <span className={i === step ? "font-medium" : s === skip ? "text-muted opacity-50" : "text-muted"}>{s}</span>
            <span className="flex h-[18px] items-center">
              {bad && s === "Checks" ? (
                <span className="flex size-[18px] items-center justify-center rounded-full bg-[#ba0c2f] text-xs font-bold text-white dark:bg-[#ff4e45] dark:text-studio-card">!</span>
              ) : i < step && s !== skip ? (
                <span className="flex size-[18px] items-center justify-center rounded-full bg-text text-studio-card">
                  <Icon name="check" size={14} />
                </span>
              ) : (
                <span className={`rounded-full bg-studio-card ${i === step ? "size-[18px] border-[5.5px] border-text" : "size-3 border-[3px] border-text/25"}`} />
              )}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function ReuseDialog({ videoId, onPick, onClose }: { videoId: string; onPick: (details: Partial<Details>) => void; onClose: () => void }) {
  const options = useEditorOptions(videoId);
  const [from, setFrom] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  return (
    <StudioDialog
      title="Reuse details"
      width={640}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!from || busy}
            onClick={async () => {
              setBusy(true);
              const details = await reuseDetails(from!);
              if (details) onPick(details);
              onClose();
            }}
            className={primary}
          >
            Reuse
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">Select a video to copy its title, description, tags, audience and other details.</p>
      <VideoPicker options={options} value={from} onPick={(v) => setFrom(v.id)} own />
    </StudioDialog>
  );
}

const Stage = ({ icon, done, label }: { icon: IconName; done: boolean; label: string }) => (
  <span title={label}>
    <Icon name={icon} className={done ? "text-text" : "text-muted opacity-60"} />
  </span>
);

export default function UploadSteps({ id, draft, levels, partner, onClose, onPublished }: { id: string; draft: Draft; levels: { id: string; name: string }[] | null; partner: boolean; onClose: () => void; onPublished: (video: { id: string; title: string; thumbnail: string; short: boolean }) => void }) {
  const router = useRouter();
  const upload = useUploads().find((u) => u.id === id);
  const uploaded = upload ? upload.done : true;
  const [status, setStatus] = useState<Status | null>(null);
  const [details, setDetails] = useState<Details>(draft.details);
  const [kept, setKept] = useState<Details>(draft.details);
  const [ads, setAds] = useState(draft.ads);
  const [custom, setCustom] = useState(draft.customThumb);
  const [test, setTest] = useState(draft.test);
  const [version, setVersion] = useState(0);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [reusing, setReusing] = useState(false);
  const [claims, setClaims] = useState(false);
  const ready = status?.status === "ready";
  const checked = ready && status.checked;
  const blocked = status?.copyright === "blocked";
  const claimed = status?.copyright === "claimed" || status?.copyright === "claim_blocked";
  const result = blocked
    ? "This is a copy of a video that was removed for copyright, so it can't be published."
    : claimed
      ? `Copyright claim found. Your video is ${status.copyright === "claimed" ? "ineligible for monetization" : "blocked"}.`
      : "No issues found";
  const failed = upload?.error ?? (status?.status === "failed" ? `Processing abandoned. ${status.error === TOO_LONG ? `${TOO_LONG}. ${needs("longVideos")}.` : "The video could not be processed."}` : null);
  const steps = partner ? PARTNER_STEPS : STEPS;
  const current = steps[step];
  const skip = ads.on ? null : "Ad suitability";

  useEffect(() => {
    if (!uploaded) return;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const poll = async () => {
      const res = await fetch(`/api/upload/${id}`).catch(() => null);
      const next = res?.ok ? ((await res.json()) as Status) : null;
      if (stop) return;
      if (next) setStatus(next);
      if (next?.status !== "failed" && !(next?.status === "ready" && next.checked)) timer = setTimeout(poll, 1500);
    };
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id, uploaded]);

  useEffect(() => {
    if (saving || kept === details || !details.title.trim()) return;
    const timer = setTimeout(() => saveDetails(id, details, true).then((r) => "ok" in r && setKept(details)), 1000);
    return () => clearTimeout(timer);
  }, [id, details, kept, saving]);

  const close = async () => {
    if (kept !== details && details.title.trim()) await saveDetails(id, details, true);
    if (partner) await saveVideoAds(id, ads);
    toast("Video saved as draft");
    onClose();
    router.refresh();
  };

  const save = async () => {
    setSaving(true);
    if (partner) await saveVideoAds(id, ads);
    const result = await saveDetails(id, details);
    if ("error" in result) {
      setSaving(false);
      setStep(0);
      return toast(result.error ?? "Couldn't save");
    }
    router.refresh();
    if (blocked || details.visibility === "private") {
      toast(details.scheduledAt && !blocked ? "Video scheduled" : "Video saved as private");
      return onClose();
    }
    onPublished({ id, title: details.title, thumbnail: status?.preview ?? "", short: Boolean(status?.isShort) });
  };

  const go = (by: number) => setStep(step + (steps[step + by] === skip ? by * 2 : by));
  const line = failed ?? (!uploaded ? `Uploading ${upload?.sent ?? 0}% ...` : checked ? `Checks complete. ${claimed ? "Copyright claim found." : blocked ? result : `${result}.`}` : ready ? "Processing complete ... Checking for issues" : `Upload complete ... Processing ${Math.round(status?.progress ?? 0)}%`);
  const heading = "text-2xl font-bold";

  return (
    <div role="dialog" aria-label={details.title || "Upload"} className="flex h-[min(90vh,860px)] w-[960px] max-w-full flex-col overflow-hidden rounded-2xl bg-studio-card">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-studio-border pr-3 pl-6">
        <h2 className="min-w-0 flex-1 truncate text-xl font-medium">{details.title || draft.fileName}</h2>
        <span className="hidden shrink-0 rounded bg-chip px-2 py-1 text-xs text-muted sm:block">{kept === details ? "Saved as draft" : "Saving ..."}</span>
        <button type="button" aria-label="Save and close" title="Save and close" onClick={close} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      <Stepper steps={steps} skip={skip} step={step} ready={uploaded} bad={checked && (blocked || claimed)} onStep={setStep} />
      <div className="flex min-h-0 flex-1 flex-col-reverse justify-end gap-6 overflow-y-auto px-6 py-6 md:flex-row md:justify-start">
        <div className="min-w-0 flex-1">
          {current === "Details" && (
            <>
              <div className="mb-4 flex items-center justify-between gap-4">
                <h3 className={heading}>Details</h3>
                <button type="button" onClick={() => setReusing(true)} className={secondary}>
                  Reuse details
                </button>
              </div>
              <DetailsForm
                key={version}
                videoId={id}
                value={details}
                onChange={setDetails}
                thumbnails={status?.thumbnails ?? []}
                customThumb={custom}
                vertical={Boolean(status?.isShort)}
                onUploadThumb={async (file) => {
                  const form = new FormData();
                  form.set("file", file);
                  const result = await uploadThumbnail(id, form);
                  if ("error" in result) return toast(result.error ?? "Couldn't upload that thumbnail");
                  setCustom(`/api/upload/${id}/thumb/custom?t=${file.lastModified}`);
                  setDetails((d) => ({ ...d, thumb: "custom" }));
                }}
                ab={{
                  test,
                  blocked: false,
                  onTest: (now, applied) => {
                    setTest(now);
                    if (applied && now?.options[0].thumb === "custom") setCustom(`/api/upload/${id}/thumb/custom?t=${Date.now()}`);
                  },
                }}
              />
            </>
          )}
          {current === "Monetization" && (
            <>
              <h3 className={heading}>Monetization</h3>
              <p className="mt-1 text-sm text-muted">Choose if you want to earn money from ads on this video</p>
              <div className="mt-4 max-w-[360px]">
                <AdsPick on={ads.on} onChange={(on) => setAds({ ...ads, on })} />
              </div>
              {ads.on && !status?.isShort && (
                <div className="mt-6">
                  <MidRolls ads={ads} duration={null} onChange={setAds} />
                </div>
              )}
            </>
          )}
          {current === "Ad suitability" && (
            <>
              <h3 className={heading}>Ad suitability</h3>
              <p className="mt-1 mb-4 text-sm text-muted">Tell us what&apos;s in your video. Your answers help decide which ads can show.</p>
              <RatingForm value={ads.rating} onChange={(rating) => setAds({ ...ads, rating })} />
              {ads.rating && (
                <div className="mt-4">
                  <RatingResult rating={ads.rating} ageRestricted={details.ageRestricted} />
                </div>
              )}
            </>
          )}
          {current === "Video elements" && (
            <>
              <h3 className={heading}>Video elements</h3>
              <p className="mt-1 text-sm text-muted">Use cards and an end screen to show viewers related videos, websites, and calls to action. <LearnMore article="upload" /></p>
              <UploadElements
                videoId={id}
                language={{ code: details.language ?? "en", name: languageName(details.language ?? "en") }}
                video={{ ready, short: Boolean(status?.isShort), duration: status?.duration ?? 0 }}
              />
            </>
          )}
          {current === "Checks" && (
            <>
              <h3 className={heading}>Checks</h3>
              <p className="mt-1 text-sm text-muted">
                We&apos;ll check your video for issues that may restrict its visibility and then you will have the opportunity to fix issues before publishing your video. <LearnMore article="upload" />
              </p>
              <div className="mt-6 flex items-center justify-between gap-6 rounded-lg border border-studio-border px-4 py-4">
                <span className="text-base font-medium">Copyright</span>
                <span className="flex items-center gap-2 text-right text-sm text-muted">
                  {checked ? result : "Checking ..."}
                  {checked && <Icon name={blocked ? "blocked" : claimed ? "moneyOff" : "check"} className={`shrink-0 ${blocked || claimed ? "text-[#ba0c2f] dark:text-[#ff4e45]" : "text-[#2ba640]"}`} />}
                  {checked && claimed && (
                    <button type="button" onClick={() => setClaims(true)} className={`${secondary} ml-2 text-text`}>
                      See details
                    </button>
                  )}
                </span>
              </div>
              <p className="mt-4 text-sm text-muted">Remember: These check results aren&apos;t final. Issues may come up in the future that impact your video.</p>
            </>
          )}
          {current === "Visibility" && (
            <>
              <h3 className={heading}>Visibility</h3>
              <p className="mt-1 mb-4 text-sm text-muted">Choose when to publish and who can see your video</p>
              {blocked ? <p className="rounded-lg border border-studio-border px-4 py-4 text-sm">{`${result} It stays private.`}</p> : <VisibilityPick videoId={id} value={details} levels={levels} onChange={setDetails} />}
            </>
          )}
        </div>
        <aside className="w-full shrink-0 md:w-[312px]">
          <div className="overflow-hidden rounded-lg bg-chip">
            {ready ? (
              <PreviewPlayer src={`/stream/${id}/master.m3u8`} poster={status.preview} duration={status.duration} />
            ) : (
              <div className="flex aspect-video items-center justify-center bg-black/90 text-sm text-white/80">{failed ? "" : uploaded ? "Processing video ..." : "Uploading video ..."}</div>
            )}
            <div className="space-y-4 px-4 py-4">
              <VideoLink id={id} short={Boolean(status?.isShort)} />
              <div>
                <p className="text-xs text-muted">Filename</p>
                <p className="truncate text-base">{draft.fileName}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
      <div className="flex h-16 shrink-0 items-center gap-3 border-t border-studio-border px-6">
        <Stage icon="upload" done={uploaded} label="Upload" />
        <Stage icon="hd" done={ready} label="Processing" />
        <Stage icon="verified" done={checked} label="Checks" />
        <span className={`min-w-0 flex-1 truncate text-sm ${failed ? "text-[#ff4e45]" : "text-muted"}`}>{line}</span>
        {step > 0 && (
          <button type="button" onClick={() => go(-1)} className={secondary}>
            Back
          </button>
        )}
        {step < steps.length - 1 ? (
          <button type="button" disabled={current === "Ad suitability" && !ads.rating} onClick={() => go(1)} className={primary}>
            Next
          </button>
        ) : (
          <button type="button" disabled={!uploaded || saving || !details.title.trim()} onClick={save} className={primary}>
            {blocked ? "Save" : details.scheduledAt ? "Schedule" : details.visibility === "public" ? "Publish" : "Save"}
          </button>
        )}
      </div>
      {claims && <ClaimsDialog videoId={id} onClose={() => setClaims(false)} />}
      {reusing && (
        <ReuseDialog
          videoId={id}
          onClose={() => setReusing(false)}
          onPick={(copied) => {
            setDetails({ ...details, ...copied });
            setVersion(version + 1);
          }}
        />
      )}
    </div>
  );
}
