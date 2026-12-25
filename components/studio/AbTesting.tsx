"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import type { AbTest } from "@/lib/abStudio";
import type { AbKind, AbResult } from "@/lib/abTests";
import { chooseAbOption, startAbTest, stopAbTest } from "@/lib/actions/abTests";
import { formatDate } from "@/lib/format";
import { useCan } from "./Access";
import StudioDialog, { blueButton, textButton } from "./StudioDialog";

type Thumb = { key: string; url: string; file?: File };
type Draft = { title: string; thumb: Thumb | null };
export type OnTest = (test: AbTest | null, applied: boolean) => void;

const KINDS: [AbKind, string][] = [
  ["title", "Title only"],
  ["thumbnail", "Thumbnail only"],
  ["both", "Title and thumbnail"],
];

const LABEL: Record<AbResult, string> = { winner: "Winner", same: "Performed Same", inconclusive: "Inconclusive", stopped: "Stopped" };

const MEANING: Record<AbResult, string> = {
  winner: "One option clearly outperformed the others based on watch time share. It's now shown to all viewers.",
  same: "All your options performed about the same. There isn't a clear winner, so pick the option you prefer.",
  inconclusive: "There was no strong statistical difference between your options, so your first option is shown to all viewers.",
  stopped: "This test ended early, so it has no result.",
};

export const isOpen = (test: AbTest | null) => test != null && test.endedAt == null;

export function AbSetup({
  videoId,
  start,
  title,
  thumb,
  thumbnails,
  onClose,
  onTest,
}: {
  videoId: string;
  start: AbKind;
  title: string;
  thumb: Thumb | null;
  thumbnails: Thumb[];
  onClose: () => void;
  onTest: OnTest;
}) {
  const [kind, setKind] = useState(start);
  const [drafts, setDrafts] = useState<Draft[]>([{ title, thumb }, { title: "", thumb: null }, { title: "", thumb: null }]);
  const [busy, setBusy] = useState(false);
  const titles = kind !== "thumbnail";
  const thumbs = kind !== "title";
  const used = drafts.filter((d) => (titles && d.title.trim()) || (thumbs && d.thumb));
  const ready = used.length > 1 && used.every((d) => (!titles || d.title.trim()) && (!thumbs || d.thumb));
  const set = (i: number, patch: Partial<Draft>) => setDrafts((all) => all.map((d, j) => (i === j ? { ...d, ...patch } : d)));

  const done = async () => {
    const form = new FormData();
    form.set("kind", kind);
    form.set("count", String(used.length));
    used.forEach((d, i) => {
      form.set(`title${i}`, d.title);
      if (thumbs && d.thumb) form.set(`thumb${i}`, d.thumb.file ?? d.thumb.key);
    });
    setBusy(true);
    const result = await startAbTest(videoId, form);
    setBusy(false);
    if ("error" in result) return toast(result.error ?? "Couldn't start the test");
    onTest(result.test ?? null, true);
    onClose();
  };

  return (
    <StudioDialog
      title="A/B Testing"
      width={920}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={textButton}>
            Cancel
          </button>
          <button type="button" disabled={!ready || busy} onClick={done} className={blueButton}>
            Done
          </button>
        </>
      }
    >
      <p className="text-[13px] text-muted">
        Add up to 3 options. Viewers will see one of them, and the option with the most watch time will be shown to everyone when the test ends. A test can take up to 2 weeks.
      </p>
      <div className="mt-4 flex flex-wrap gap-x-8">
        {KINDS.map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 py-2 text-[15px]">
            <input type="radio" name="ab-kind" checked={kind === key} onChange={() => setKind(key)} className="size-5 accent-blue" />
            {label}
          </label>
        ))}
      </div>
      <ul className="mt-3 grid gap-4 pb-2 sm:grid-cols-3">
        {drafts.map((d, i) => (
          <li key={i} className="min-w-0">
            <p className="mb-2 text-[13px] font-medium">
              Option {i + 1}
              {i === 0 && <span className="font-normal text-muted"> • Default</span>}
              {i === 2 && <span className="font-normal text-muted"> • Optional</span>}
            </p>
            {thumbs && (
              <>
                <label className={`flex aspect-video cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded text-[11px] text-muted focus-within:outline-2 focus-within:outline-blue hover:bg-hover ${d.thumb ? "" : "border border-dashed border-studio-border"}`}>
                  {d.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.thumb.url} alt={`Thumbnail for option ${i + 1}`} className="size-full object-cover" />
                  ) : (
                    <>
                      <Icon name="cloudUpload" size={20} />
                      Upload file
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    aria-label={`Upload a thumbnail for option ${i + 1}`}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) set(i, { thumb: { key: "file", url: URL.createObjectURL(file), file } });
                    }}
                  />
                </label>
                <div className="mt-2 flex gap-1">
                  {thumbnails.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      aria-label={`Use thumbnail ${t.key} for option ${i + 1}`}
                      onClick={() => set(i, { thumb: t })}
                      className={`aspect-video min-w-0 flex-1 overflow-hidden rounded-sm ${d.thumb?.key === t.key ? "outline-2 outline-offset-1 outline-text" : "opacity-80 hover:opacity-100"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.url} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              </>
            )}
            {titles && (
              <label className={`block rounded border border-studio-border px-3 py-2 focus-within:border-blue ${thumbs ? "mt-3" : ""}`}>
                <span className="sr-only">Title for option {i + 1}</span>
                <textarea
                  value={d.title}
                  onChange={(e) => set(i, { title: e.target.value.replace(/\n/g, "").slice(0, 100) })}
                  rows={3}
                  placeholder="Add a title"
                  className="w-full resize-none bg-transparent text-[15px] outline-none"
                />
                <span className="block text-right text-xs text-muted">{d.title.length}/100</span>
              </label>
            )}
          </li>
        ))}
      </ul>
    </StudioDialog>
  );
}

function Options({ test, action }: { test: AbTest; action?: (option: number) => React.ReactNode }) {
  return (
    <ul>
      {test.options.map((o, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-studio-border py-3">
          {o.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.image} alt={`Thumbnail for option ${i + 1}`} className="aspect-video w-[120px] shrink-0 rounded object-cover" />
          )}
          <div className="min-w-[160px] flex-1">
            <p className="line-clamp-2 text-[15px]">{o.title ?? `Option ${i + 1}`}</p>
            {test.winner === i && <span className="mt-1 inline-block rounded-sm bg-[#2ba640] px-1.5 text-xs leading-5 font-medium text-white">Winner</span>}
          </div>
          {test.startedAt != null && (
            <div className="w-[150px]">
              <p className="flex justify-between text-[13px]">
                <span className="text-muted">Watch time share</span>
                {o.share == null ? "–" : `${(o.share * 100).toFixed(1)}%`}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-studio-border">
                <div className={`h-full rounded-full ${test.winner === i ? "bg-[#2ba640]" : "bg-[#3ea6ff]"}`} style={{ width: `${(o.share ?? 0) * 100}%` }} />
              </div>
            </div>
          )}
          {action?.(i)}
        </li>
      ))}
    </ul>
  );
}

function progress(test: AbTest) {
  if (test.result) return MEANING[test.result];
  if (test.startedAt == null || test.endsAt == null) return "Your test will start when your video is published.";
  const dates = `Started ${formatDate(test.startedAt)} • Ends by ${formatDate(test.endsAt)}`;
  return test.options.some((o) => o.share != null) ? dates : `${dates}. Results will show here once viewers have watched.`;
}

export function AbPanel({ videoId, test }: { videoId: string; test: AbTest }) {
  const router = useRouter();
  return <AbReport videoId={videoId} test={test} onTest={() => router.refresh()} />;
}

export function AbReport({ videoId, test, onTest }: { videoId: string; test: AbTest; onTest: OnTest }) {
  const canEdit = useCan("edit");
  const [managing, setManaging] = useState(false);
  const [busy, setBusy] = useState(false);
  const open = isOpen(test);

  const run = async (work: Promise<AbTest | null>, applied: boolean, done: string) => {
    setBusy(true);
    const next = await work;
    setBusy(false);
    setManaging(false);
    onTest(next, applied);
    toast(done);
  };

  return (
    <section className="rounded border border-studio-border bg-studio-card px-4 pt-3 pb-1">
      <div className="flex items-center gap-3">
        <h3 className="text-[15px] font-medium">How your A/B test {open ? "is going" : "went"}</h3>
        {test.result && test.result !== "winner" && <span className="rounded-sm bg-chip px-1.5 text-xs leading-5 font-medium">{LABEL[test.result]}</span>}
        <button type="button" onClick={() => setManaging(true)} className="ml-auto h-9 shrink-0 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
          Manage test
        </button>
      </div>
      <p className="mt-1 mb-3 text-[13px] text-muted">{progress(test)}</p>
      <Options test={test} />
      {managing && (
        <StudioDialog
          title="Manage test"
          width={680}
          scroll
          onClose={() => setManaging(false)}
          actions={
            <>
              {canEdit && open && (
                <button type="button" disabled={busy} onClick={() => run(stopAbTest(videoId), false, "Test stopped")} className={textButton}>
                  {test.startedAt == null ? "Cancel test" : "Stop test"}
                </button>
              )}
              <button type="button" onClick={() => setManaging(false)} className={blueButton}>
                Done
              </button>
            </>
          }
        >
          <p className="mb-3 text-[13px] text-muted">{open && test.startedAt != null ? "If you change your video's title or thumbnail, the test stops and you'll need to start a new one." : progress(test)}</p>
          <Options
            test={test}
            action={(i) =>
              open ? null : test.used === i ? (
                <span className="w-[140px] text-center text-[13px] text-muted">Shown to everyone</span>
              ) : (
                canEdit && (
                  <button type="button" disabled={busy} onClick={() => run(chooseAbOption(videoId, i), true, "Changes saved")} className="h-9 w-[140px] rounded-sm text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                    Use this one
                  </button>
                )
              )
            }
          />
        </StudioDialog>
      )}
    </section>
  );
}
