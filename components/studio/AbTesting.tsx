"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import type { AbTest } from "@/lib/abStudio";
import type { AbKind, AbResult } from "@/lib/abTests";
import { chooseAbOption, startAbTest, stopAbTest } from "@/lib/actions/abTests";
import { formatDate } from "@/lib/format";
import { useCan } from "./Access";
import StudioDialog from "./StudioDialog";
import { input, primary, secondary } from "./styles";

type Thumb = { key: string; url: string; file?: File };
type Draft = { title: string; thumb: Thumb | null };
export type OnTest = (test: AbTest | null, applied: boolean) => void;

export type Start = AbKind | "choose";

const EXPERIMENTS: [AbKind, IconName, string, string][] = [
  ["thumbnail", "compare", "A/B test", "Compare up to 3 options. The one with the most watch time is shown to everyone when the test ends."],
  ["dynamic", "images", "Dynamic thumbnails", "Show each viewer the thumbnail that works best for them. This runs until you stop it."],
];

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
  start: Start;
  title: string;
  thumb: Thumb | null;
  thumbnails: Thumb[];
  onClose: () => void;
  onTest: OnTest;
}) {
  const [kind, setKind] = useState(start);
  const [drafts, setDrafts] = useState<Draft[]>([{ title, thumb }, { title: "", thumb: null }, { title: "", thumb: null }]);
  const [busy, setBusy] = useState(false);
  const dynamic = kind === "dynamic";
  const titles = kind !== "thumbnail";
  const thumbs = kind !== "title";
  const option = dynamic ? "Thumbnail" : "Option";
  const used = drafts.filter((d) => (titles && d.title.trim()) || (thumbs && d.thumb));
  const ready = used.length > 1 && used.every((d) => (!titles || dynamic || d.title.trim()) && (!thumbs || d.thumb));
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

  if (kind === "choose")
    return (
      <StudioDialog title="Experiments" scroll onClose={onClose}>
        <div className="-mx-6 -my-3">
          {EXPERIMENTS.map(([key, icon, label, text]) => (
            <button key={key} type="button" onClick={() => setKind(key)} className="flex w-full items-center gap-4 px-6 py-4 text-left hover:bg-hover">
              <Icon name={icon} />
              <span className="min-w-0 flex-1">
                <span className="block text-base">{label}</span>
                <span className="block text-sm text-muted">{text}</span>
              </span>
              <Icon name="chevronRight" />
            </button>
          ))}
        </div>
      </StudioDialog>
    );

  return (
    <StudioDialog
      title={dynamic ? "Dynamic thumbnails" : "A/B Testing"}
      width={920}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={start === "choose" ? () => setKind("choose") : onClose} className={secondary}>
            {start === "choose" ? "Back" : "Cancel"}
          </button>
          <button type="button" disabled={!ready || busy} onClick={done} className={primary}>
            Done
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">
        {dynamic
          ? "Add 2 or 3 thumbnails, each with its own title if you like. Different viewers see different ones, and we keep adjusting to get you the most watch time. Viewers who see your video in another language always get Thumbnail 1."
          : "Add up to 3 options. Viewers will see one of them, and the option with the most watch time will be shown to everyone when the test ends. A test can take up to 2 weeks."}
      </p>
      {!dynamic && (
        <div className="mt-4 flex flex-wrap gap-x-8">
          {KINDS.map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center gap-3 py-2 text-base">
              <input type="radio" name="ab-kind" checked={kind === key} onChange={() => setKind(key)} className="size-5 accent-text" />
              {label}
            </label>
          ))}
        </div>
      )}
      <ul className="mt-3 grid gap-4 pb-2 sm:grid-cols-3">
        {drafts.map((d, i) => (
          <li key={i} className="min-w-0">
            <p className="mb-2 text-sm font-medium">
              {option} {i + 1}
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
                      className={`aspect-video min-w-0 flex-1 overflow-hidden rounded ${d.thumb?.key === t.key ? "outline-2 outline-offset-1 outline-text" : "opacity-80 hover:opacity-100"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.url} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              </>
            )}
            {titles && (
              <label className={`block ${input} px-3 py-2 ${thumbs ? "mt-3" : ""}`}>
                <span className="sr-only">Title for option {i + 1}</span>
                <textarea
                  value={d.title}
                  onChange={(e) => set(i, { title: e.target.value.replace(/\n/g, "").slice(0, 100) })}
                  rows={3}
                  placeholder={dynamic ? "Add a title (optional)" : "Add a title"}
                  className="w-full resize-none bg-transparent text-base outline-none"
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
  const dynamic = test.kind === "dynamic";
  return (
    <ul>
      {test.options.map((o, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-studio-border py-3">
          {o.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.image} alt={`Thumbnail for option ${i + 1}`} className="aspect-video w-[120px] shrink-0 rounded object-cover" />
          )}
          <div className="min-w-[160px] flex-1">
            <p className="line-clamp-2 text-base">{o.title ?? `${dynamic ? "Thumbnail" : "Option"} ${i + 1}`}</p>
            {!dynamic && test.winner === i && <span className="mt-1 inline-block rounded bg-[#2ba640] px-1.5 text-xs leading-5 font-medium text-white">Winner</span>}
          </div>
          {test.startedAt != null && (
            <div className="w-[150px]">
              <p className="flex justify-between text-sm">
                <span className="text-muted">{dynamic ? "Works best for" : "Watch time share"}</span>
                {o.share == null ? "–" : `${(o.share * 100).toFixed(1)}%`}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-studio-border">
                <div className={`h-full rounded-full ${!dynamic && test.winner === i ? "bg-[#2ba640]" : "bg-[var(--viz-main)]"}`} style={{ width: `${(o.share ?? 0) * 100}%` }} />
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
  const dynamic = test.kind === "dynamic";
  if (test.result && !dynamic) return MEANING[test.result];
  if (test.startedAt == null || test.endsAt == null) return `Your ${dynamic ? "experiment" : "test"} will start when your video is published.`;
  if (dynamic) return `${formatDate(test.startedAt)} – ${test.endedAt ? formatDate(test.endedAt) : "now"}`;
  const dates = `Started ${formatDate(test.startedAt)} • Ends by ${formatDate(test.endsAt)}`;
  return test.options.some((o) => o.share != null) ? dates : `${dates}. Results will show here once viewers have watched.`;
}

export function AbPanel({ videoId, test }: { videoId: string; test: AbTest }) {
  const router = useRouter();
  return <AbReport videoId={videoId} test={test} onTest={() => router.refresh()} />;
}

function Gain({ test }: { test: AbTest }) {
  const { gain } = test;
  if (test.startedAt == null) return null;
  return (
    <>
      <dl className="mb-5 flex flex-wrap gap-x-12 gap-y-4">
        <div>
          <dt className="text-sm text-muted">Status</dt>
          <dd className="mt-1 text-xl">{test.endedAt ? "Stopped" : "Running"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Watch time gain</dt>
          <dd className={`mt-1 text-xl ${gain && gain > 0 ? "text-[#2ba640]" : ""}`}>{gain == null ? "–" : `${gain > 0 ? "+" : ""}${(gain * 100).toFixed(1)}%`}</dd>
        </div>
      </dl>
      {gain == null && <p className="mb-5 text-sm text-muted">There isn&apos;t enough data to show a watch time gain. It takes at least 24 hours or 30,000 impressions.</p>}
      <h4 className="mb-3 text-sm font-medium">
        Recent performance <span className="font-normal text-muted">({test.endedAt ? "The last 24 hours before it stopped" : "Last 24 hours"})</span>
      </h4>
    </>
  );
}

export function ManageTest({ videoId, test, onClose, onTest }: { videoId: string; test: AbTest; onClose: () => void; onTest: OnTest }) {
  const canEdit = useCan("edit");
  const [busy, setBusy] = useState(false);
  const open = isOpen(test);
  const dynamic = test.kind === "dynamic";
  const name = dynamic ? "experiment" : "test";

  const run = async (work: Promise<AbTest | null>, applied: boolean, done: string) => {
    setBusy(true);
    const next = await work;
    setBusy(false);
    onClose();
    onTest(next, applied);
    toast(done);
  };

  return (
    <StudioDialog
      title={dynamic ? "Dynamic thumbnails" : "Manage test"}
      width={680}
      scroll
      onClose={onClose}
      actions={
        <>
          {canEdit && open && (
            <button type="button" disabled={busy} onClick={() => run(stopAbTest(videoId), dynamic, dynamic ? "Dynamic thumbnails stopped" : "Test stopped")} className={secondary}>
              {test.startedAt == null ? `Cancel ${name}` : dynamic ? "Stop" : "Stop test"}
            </button>
          )}
          <button type="button" onClick={onClose} className={primary}>
            Done
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">{open && test.startedAt != null ? `If you change your video's title or thumbnail, the ${name} stops and you'll need to start a new one.` : progress(test)}</p>
      {dynamic && <Gain test={test} />}
      <Options
        test={test}
        action={(i) =>
          open ? null : test.used === i ? (
            <span className="w-[140px] text-center text-sm text-muted">Shown to everyone</span>
          ) : (
            canEdit && (
              <button type="button" disabled={busy} onClick={() => run(chooseAbOption(videoId, i), true, "Changes saved")} className={`${secondary} w-[140px]`}>
                Use this one
              </button>
            )
          )
        }
      />
    </StudioDialog>
  );
}

export function AbReport({ videoId, test, onTest }: { videoId: string; test: AbTest; onTest: OnTest }) {
  const [managing, setManaging] = useState(false);
  const dynamic = test.kind === "dynamic";

  return (
    <section className="rounded-lg border border-studio-border px-4 pt-3 pb-1">
      <div className="flex items-center gap-3">
        <h3 className="text-base font-medium">{dynamic ? "Dynamic thumbnails" : `How your A/B test ${isOpen(test) ? "is going" : "went"}`}</h3>
        {!dynamic && test.result && test.result !== "winner" && <span className="rounded bg-chip px-1.5 text-xs leading-5 font-medium">{LABEL[test.result]}</span>}
        <button type="button" onClick={() => setManaging(true)} className={`${secondary} ml-auto`}>
          {dynamic ? "View Experiment" : "Manage test"}
        </button>
      </div>
      <p className="mt-1 mb-3 text-sm text-muted">{progress(test)}</p>
      {dynamic && <Gain test={test} />}
      <Options test={test} />
      {managing && <ManageTest videoId={videoId} test={test} onClose={() => setManaging(false)} onTest={onTest} />}
    </section>
  );
}
