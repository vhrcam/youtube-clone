"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useOrigin } from "@/components/useOrigin";
import type { AbTest } from "@/lib/abStudio";
import { saveVideoAds } from "@/lib/actions/monetization";
import { saveDetails, uploadCaptions, uploadThumbnail, type Details } from "@/lib/actions/studio";
import type { VideoAds } from "@/lib/adBreaks";
import type { UploadDefaults } from "@/lib/studio";
import DetailsForm, { Radio } from "./DetailsForm";
import { AdsPick, MidRolls, RatingForm, RatingResult } from "./Monetization";

type Status = { status: string; progress: number; error: string | null; isShort: boolean; thumbnails: { key: string; url: string }[] };
const STEPS = ["Details", "Video elements", "Checks", "Visibility"];
const PARTNER_STEPS = ["Details", "Monetization", "Ad suitability", "Video elements", "Checks", "Visibility"];
const NEW_ADS: VideoAds = { on: true, rating: null, auto: true, breaks: [] };

const blank = (title: string): Details => ({
  title,
  description: "",
  tags: [],
  category: "People & Blogs",
  madeForKids: false,
  ageRestricted: false,
  comments: "on",
  license: "youtube",
  thumb: "auto1",
  visibility: "private",
  scheduledAt: null,
  premiere: false,
});

function Stepper({ steps, skip, step, setStep, ready }: { steps: string[]; skip: string | null; step: number; setStep: (n: number) => void; ready: boolean }) {
  return (
    <ol className="flex items-start justify-center px-6">
      {steps.map((s, i) => (
        <li key={s} className="flex items-start">
          {i > 0 && <span className={`mt-[11px] h-0.5 ${steps.length > 4 ? "w-10" : "w-24"} ${i <= step ? "bg-blue" : "bg-studio-border"}`} />}
          <button type="button" disabled={s === skip || (!ready && i > step)} onClick={() => setStep(i)} className="flex w-24 flex-col items-center gap-2 text-[13px]">
            <span className={`flex size-6 items-center justify-center rounded-full border-2 ${i < step ? "border-blue bg-blue text-white" : i === step ? "border-blue" : "border-studio-border"}`}>
              {i < step ? <Icon name="check" size={16} /> : i === step ? <span className="size-2.5 rounded-full bg-blue" /> : null}
            </span>
            <span className={i === step ? "font-medium" : s === skip ? "text-muted opacity-50" : "text-muted"}>{s}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export default function UploadDialog({ members = false, partner = false }: { members?: boolean; partner?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(params.get("upload") === "1");
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [uploaded, setUploaded] = useState(0);
  const [uploadDone, setUploadDone] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [details, setDetails] = useState<Details>(blank(""));
  const [customThumb, setCustomThumb] = useState<string | null>(null);
  const [test, setTest] = useState<AbTest | null>(null);
  const [subtitles, setSubtitles] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [ads, setAds] = useState(NEW_ADS);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const origin = useOrigin();
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("studio:upload", show);
    return () => window.removeEventListener("studio:upload", show);
  }, []);

  useEffect(() => {
    if (!id || !uploadDone) return;
    let stop = false;
    const poll = async () => {
      const res = await fetch(`/api/upload/${id}`);
      if (!res.ok || stop) return;
      const next = (await res.json()) as Status;
      setStatus(next);
      if (next.status !== "ready" && next.status !== "failed") setTimeout(poll, 1500);
    };
    poll();
    return () => {
      stop = true;
    };
  }, [id, uploadDone]);

  const reset = useCallback(() => {
    setOpen(false);
    setId(null);
    setUploaded(0);
    setUploadDone(false);
    setStatus(null);
    setStep(0);
    setAds(NEW_ADS);
    setError(null);
    setCustomThumb(null);
    setTest(null);
    setSubtitles(null);
    setPublished(null);
    if (params.get("upload")) router.replace("/studio/content");
    router.refresh();
  }, [params, router]);

  const start = async (file: File) => {
    if (!file.type.startsWith("video/")) return setError("Invalid file format.");
    setError(null);
    const res = await fetch("/api/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fileName: file.name }) });
    const data = (await res.json()) as { id?: string; error?: string; defaults?: UploadDefaults };
    if (!data.id) return setError(data.error ?? "Upload failed");
    setId(data.id);
    setFileName(file.name);
    const title = file.name.replace(/\.[^.]+$/, "").slice(0, 100);
    const d = data.defaults;
    setDetails(d ? { ...blank(d.title || title), description: d.description, tags: d.tags, visibility: d.visibility, category: d.category, license: d.license, comments: d.comments } : blank(title));
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/upload/${data.id}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setUploaded(Math.floor((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status === 200 ? setUploadDone(true) : setError("Upload failed. Try again."));
    xhr.onerror = () => setError("Upload failed. Check your connection and try again.");
    xhr.send(file);
  };

  const save = async () => {
    if (!id) return;
    setSaving(true);
    if (partner) await saveVideoAds(id, ads);
    const result = await saveDetails(id, details);
    setSaving(false);
    if ("error" in result) {
      setStep(0);
      return toast(result.error ?? "Couldn't save");
    }
    if (details.visibility === "private" && !details.premiere) {
      toast(details.scheduledAt ? "Video scheduled" : "Video saved as private");
      reset();
    } else setPublished(`${location.origin}/watch?v=${id}`);
  };

  if (!open) return null;

  const steps = partner ? PARTNER_STEPS : STEPS;
  const current = steps[step];
  const skip = ads.on ? null : "Ad suitability";
  const go = (by: number) => setStep(step + (steps[step + by] === skip ? by * 2 : by));
  const ready = status?.status === "ready";
  const statusLine = error
    ? error
    : !uploadDone
      ? `Uploading ${uploaded}% ...`
      : status?.status === "failed"
        ? "Processing abandoned. The video could not be processed."
        : ready
          ? "Checks complete. No issues found."
          : `Upload complete ... Processing ${Math.round(status?.progress ?? 0)}%`;

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-6">
      {published ? (
        <div role="dialog" aria-label="Video published" className="w-[560px] max-w-full rounded-xl bg-studio-card p-6">
          <h2 className="text-xl font-medium">Video published</h2>
          <p className="mt-4 text-[13px] text-muted">Share a link</p>
          <div className="mt-1 flex items-center gap-2 rounded bg-studio-bg px-3 py-2">
            <a href={published} target="_blank" rel="noreferrer" className="flex-1 truncate text-[15px] text-blue">
              {published}
            </a>
            <button
              aria-label="Copy video link"
              onClick={() => {
                navigator.clipboard?.writeText(published);
                toast("Link copied to clipboard");
              }}
              className="flex size-9 items-center justify-center rounded-full hover:bg-hover"
            >
              <Icon name="copy" />
            </button>
          </div>
          <div className="mt-6 flex justify-end">
            <button onClick={reset} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
              Close
            </button>
          </div>
        </div>
      ) : !id ? (
        <div
          role="dialog"
          aria-label="Upload videos"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) start(file);
          }}
          className="flex h-[min(85vh,700px)] w-[960px] max-w-full flex-col rounded-xl bg-studio-card"
        >
          <div className="flex h-16 items-center justify-between border-b border-studio-border px-6">
            <h2 className="text-xl font-medium">Upload videos</h2>
            <button aria-label="Close" onClick={reset} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" />
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className={`flex size-[136px] items-center justify-center rounded-full ${dragging ? "bg-blue text-white" : "bg-studio-bg text-muted"}`}>
              <Icon name="upload" size={64} />
            </div>
            <p className="mt-6 text-[15px]">Drag and drop video files to upload</p>
            <p className="mt-1 text-[13px] text-muted">Your videos will be private until you publish them.</p>
            {error && <p className="mt-3 text-[13px] text-[#cc0000]">{error}</p>}
            <button onClick={() => picker.current?.click()} className="mt-8 h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
              Select files
            </button>
            <input
              ref={picker}
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) start(file);
              }}
            />
          </div>
          <p className="px-6 pb-6 text-center text-xs text-muted">
            By submitting your videos to YouTube, you acknowledge that you agree to YouTube&apos;s Terms of Service and Community Guidelines. Please make sure that you do
            not violate others&apos; copyright or privacy rights.
          </p>
        </div>
      ) : (
        <div role="dialog" aria-label={details.title || "Upload"} className="flex h-[min(90vh,860px)] w-[960px] max-w-full flex-col rounded-xl bg-studio-card">
          <div className="flex h-16 shrink-0 items-center justify-between px-6">
            <h2 className="truncate text-xl font-medium">{details.title || fileName}</h2>
            <div className="flex items-center gap-1">
              <span className="text-[13px] text-muted">{details.visibility === "private" ? "Saved as private" : ""}</span>
              <button aria-label="Close" onClick={reset} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" />
              </button>
            </div>
          </div>
          <Stepper steps={steps} skip={skip} step={step} setStep={setStep} ready={uploadDone} />
          <div className="mt-4 flex min-h-0 flex-1 gap-6 overflow-y-auto border-t border-studio-border px-6 py-6">
            <div className="min-w-0 flex-1">
              {current === "Details" && (
                <>
                  <h3 className="mb-4 text-2xl font-medium">Details</h3>
                  <DetailsForm
                    videoId={id}
                    value={details}
                    onChange={setDetails}
                    thumbnails={status?.thumbnails ?? []}
                    customThumb={customThumb}
                    vertical={Boolean(status?.isShort)}
                    onUploadThumb={async (file) => {
                      const form = new FormData();
                      form.set("file", file);
                      const result = await uploadThumbnail(id, form);
                      if ("error" in result) return toast(result.error ?? "Couldn't upload that thumbnail");
                      setCustomThumb(`/api/upload/${id}/thumb/custom?t=${file.lastModified}`);
                      setDetails((d) => ({ ...d, thumb: "custom" }));
                    }}
                    ab={{
                      test,
                      blocked: false,
                      onTest: (now, applied) => {
                        setTest(now);
                        if (applied && now?.options[0].thumb === "custom") setCustomThumb(`/api/upload/${id}/thumb/custom?t=${Date.now()}`);
                      },
                    }}
                  />
                </>
              )}
              {current === "Monetization" && (
                <>
                  <h3 className="text-2xl font-medium">Monetization</h3>
                  <p className="mt-1 text-[13px] text-muted">Choose if you want to earn money from ads on this video</p>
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
                  <h3 className="text-2xl font-medium">Ad suitability</h3>
                  <p className="mt-1 mb-4 text-[13px] text-muted">Tell us what&apos;s in your video. Your answers help decide which ads can show.</p>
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
                  <h3 className="text-2xl font-medium">Video elements</h3>
                  <p className="mt-1 text-[13px] text-muted">Use cards and an end screen to show viewers related videos, websites, and calls to action.</p>
                  {[
                    { title: "Add subtitles", text: subtitles ? `Added: ${subtitles}` : "Reach a broader audience by adding subtitles to your video", enabled: true },
                    { title: "Add an end screen", text: "Promote related content at the end of your video", enabled: false },
                    { title: "Add cards", text: "Promote related content during your video", enabled: false },
                    { title: "Add a quiz", text: "Make your videos more interactive with quizzes", enabled: false },
                  ].map((row) => (
                    <div key={row.title} className="mt-4 flex items-center gap-4 rounded border border-studio-border bg-studio-bg px-4 py-4">
                      <div className="flex-1">
                        <p className="text-[15px] font-medium">{row.title}</p>
                        <p className="text-[13px] text-muted">{row.text}</p>
                      </div>
                      {row.enabled ? (
                        <label className="flex h-9 cursor-pointer items-center rounded-sm px-4 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                          {subtitles ? "Replace" : "Add"}
                          <input
                            type="file"
                            accept=".srt,.vtt"
                            hidden
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              const form = new FormData();
                              form.set("file", file);
                              form.set("lang", "en");
                              form.set("label", "English");
                              const result = await uploadCaptions(id, form);
                              if ("error" in result) toast(result.error ?? "Couldn't add subtitles");
                              else setSubtitles(`English (${file.name})`);
                            }}
                          />
                        </label>
                      ) : (
                        <button disabled className="h-9 rounded-sm px-4 text-sm font-medium text-muted uppercase">
                          Add
                        </button>
                      )}
                    </div>
                  ))}
                </>
              )}
              {current === "Checks" && (
                <>
                  <h3 className="text-2xl font-medium">Checks</h3>
                  <p className="mt-1 text-[13px] text-muted">We&apos;ll check your video for issues that may restrict its visibility and then you will have the opportunity to fix issues before publishing your video.</p>
                  <div className="mt-6 flex items-center justify-between border-b border-studio-border pb-4">
                    <span className="text-[15px] font-medium">Copyright</span>
                    <span className="flex items-center gap-2 text-[13px] text-muted">
                      {ready ? "No issues found" : "Checking ..."}
                      {ready && <Icon name="check" className="text-[#2ba640]" />}
                    </span>
                  </div>
                  <p className="mt-4 text-[13px] text-muted">Remember: These check results aren&apos;t final. Issues may come up in the future that impact your video.</p>
                </>
              )}
              {current === "Visibility" && (
                <>
                  <h3 className="text-2xl font-medium">Visibility</h3>
                  <p className="mt-1 text-[13px] text-muted">Choose when to publish and who can see your video</p>
                  <div className="mt-4 rounded border border-studio-border px-4 py-3">
                    <p className="text-[15px] font-medium">Save or publish</p>
                    <p className="text-[13px] text-muted">Make your video public, unlisted, or private</p>
                    <div className="mt-2 pl-2">
                      <Radio checked={details.visibility === "private" && !details.scheduledAt} onChange={() => setDetails({ ...details, visibility: "private", scheduledAt: null })} label="Private" help="Only you and people you choose can watch your video" />
                      <Radio checked={details.visibility === "unlisted"} onChange={() => setDetails({ ...details, visibility: "unlisted", scheduledAt: null })} label="Unlisted" help="Anyone with the video link can watch your video" />
                      {members && (
                        <Radio
                          checked={details.visibility === "members"}
                          onChange={() => setDetails({ ...details, visibility: "members", scheduledAt: null, premiere: false })}
                          label="Members only"
                          help="Only your channel members can watch your video"
                        />
                      )}
                      <Radio checked={details.visibility === "public"} onChange={() => setDetails({ ...details, visibility: "public", scheduledAt: null, premiere: false })} label="Public" help="Everyone can watch your video" />
                      {details.visibility === "public" && !details.scheduledAt && (
                        <label className="ml-9 flex cursor-pointer items-center gap-3 py-1 text-[15px]">
                          <input type="checkbox" checked={Boolean(details.premiere)} onChange={(e) => setDetails({ ...details, premiere: e.target.checked })} className="size-4 accent-[#065fd4]" />
                          Set as instant Premiere
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 rounded border border-studio-border px-4 py-3">
                    <Radio
                      checked={Boolean(details.scheduledAt)}
                      onChange={() => setDetails({ ...details, visibility: "private", scheduledAt: Date.now() + 86_400_000, premiere: false })}
                      label="Schedule"
                      help="Select a date to make your video public."
                    />
                    {details.scheduledAt && (
                      <input
                        type="datetime-local"
                        value={new Date(details.scheduledAt - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)}
                        onChange={(e) => setDetails({ ...details, scheduledAt: new Date(e.target.value).getTime() || details.scheduledAt })}
                        className="mt-2 ml-9 rounded border border-studio-border bg-transparent px-3 py-2 text-[15px]"
                      />
                    )}
                    {details.scheduledAt && (
                      <label className="mt-3 ml-9 flex cursor-pointer items-start gap-3 text-[15px]">
                        <input type="checkbox" checked={Boolean(details.premiere)} onChange={(e) => setDetails({ ...details, premiere: e.target.checked })} className="mt-1 size-4 accent-[#065fd4]" />
                        <span>
                          Set as Premiere
                          <span className="block text-[13px] text-muted">Make a public watch page now so viewers can set reminders and chat before the video premieres</span>
                        </span>
                      </label>
                    )}
                  </div>
                </>
              )}
            </div>
            <aside className="w-[320px] shrink-0">
              <div className="overflow-hidden rounded bg-studio-bg">
                <div className="flex aspect-video items-center justify-center bg-black text-[13px] text-white/80">
                  {ready && status?.thumbnails.length ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={details.thumb === "custom" && customThumb ? customThumb : (status.thumbnails.find((t) => t.key === details.thumb) ?? status.thumbnails[0]).url} alt="" className="size-full object-contain" />
                  ) : (
                    "Processing video ..."
                  )}
                </div>
                <div className="space-y-3 px-4 py-3">
                  <div>
                    <p className="text-xs text-muted">Video link</p>
                    <a href={`/watch?v=${id}`} target="_blank" rel="noreferrer" className="block truncate text-[15px] text-blue">
                      {origin}/watch?v={id}
                    </a>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Filename</p>
                    <p className="truncate text-[15px]">{fileName}</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
          <div className="flex h-16 shrink-0 items-center gap-4 border-t border-studio-border px-6">
            <Icon name={ready ? "check" : "cloudUpload"} className={ready ? "text-[#2ba640]" : "text-muted"} />
            <span className={`flex-1 truncate text-[13px] ${error || status?.status === "failed" ? "text-[#cc0000]" : "text-muted"}`}>{statusLine}</span>
            {step > 0 && (
              <button onClick={() => go(-1)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                Back
              </button>
            )}
            {step < steps.length - 1 ? (
              <button disabled={current === "Ad suitability" && !ads.rating} onClick={() => go(1)} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50">
                Next
              </button>
            ) : (
              <button disabled={!uploadDone || saving || !details.title.trim()} onClick={save} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50">
                {details.premiere ? "Set as Premiere" : details.scheduledAt ? "Schedule" : details.visibility === "public" ? "Publish" : "Save"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
