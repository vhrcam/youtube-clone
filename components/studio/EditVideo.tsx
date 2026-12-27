"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useOrigin } from "@/components/useOrigin";
import type { AbTest } from "@/lib/abStudio";
import { type Details, saveDetails, uploadThumbnail } from "@/lib/actions/studio";
import { formatDate } from "@/lib/format";
import type { Notice } from "@/lib/notices";
import DetailsForm from "./DetailsForm";
import NoticeIcon from "./NoticeIcon";
import PreviewPlayer from "./PreviewPlayer";
import { primary, secondary } from "./styles";
import VideoOptions, { type OptionsVideo } from "./VideoOptions";
import VisibilityPick, { VISIBILITY } from "./VisibilityPick";

const field = "text-xs text-muted";
const boxed = "rounded-lg border border-studio-border px-3 py-2";

export function VideoLink({ id, short }: { id: string; short: boolean }) {
  const origin = useOrigin();
  const url = `${origin}/${short ? `shorts/${id}` : `watch?v=${id}`}`;
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className={field}>Video link</p>
        <a href={url} target="_blank" rel="noreferrer" className="block truncate text-base text-blue">
          {url.replace(/^https?:\/\//, "")}
        </a>
      </div>
      <button
        type="button"
        aria-label="Copy video link"
        title="Copy video link"
        onClick={() => {
          navigator.clipboard?.writeText(url);
          toast("Link copied to clipboard");
        }}
        className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover"
      >
        <Icon name="copy" />
      </button>
    </div>
  );
}

export default function EditVideo({
  video,
  initial,
  thumbnails,
  customThumb,
  vertical,
  fileName,
  qualities,
  stream,
  notices,
  extras,
  shopping,
  levels = null,
  test: saved,
  canTest,
}: {
  video: OptionsVideo;
  initial: Details;
  thumbnails: { key: string; url: string }[];
  customThumb: string | null;
  vertical: boolean;
  fileName: string;
  qualities: number[];
  stream: string;
  notices: Notice[];
  extras?: React.ReactNode;
  shopping?: React.ReactNode;
  levels?: { id: string; name: string }[] | null;
  test: AbTest | null;
  canTest: boolean;
}) {
  const router = useRouter();
  const { id } = video;
  const [details, setDetails] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [custom, setCustom] = useState(customThumb);
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState({ saved, now: saved });
  if (test.saved !== saved) setTest({ saved, now: saved });
  const panel = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(details) !== JSON.stringify(initial);
  const [icon, label] = VISIBILITY[details.scheduledAt ? "scheduled" : (details.visibility ?? "private")];

  const save = async () => {
    setSaving(true);
    const result = await saveDetails(id, details);
    setSaving(false);
    if ("error" in result) return toast(result.error ?? "Couldn't save");
    toast("Changes saved");
    router.refresh();
  };

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-[32px] leading-10 font-bold">Video details</h1>
        <button type="button" disabled={!dirty} onClick={() => setDetails(initial)} className={secondary}>
          Undo changes
        </button>
        <button type="button" disabled={!dirty || saving} onClick={save} className={primary}>
          Save
        </button>
        <VideoOptions video={video} side="right" onDeleted={() => router.push("/studio/content")} />
      </div>
      <div className="mt-6 flex flex-col gap-6 xl:flex-row">
        <div className="min-w-0 flex-1">
          <DetailsForm
            videoId={id}
            value={details}
            onChange={setDetails}
            thumbnails={thumbnails}
            customThumb={custom}
            vertical={vertical}
            onUploadThumb={async (file) => {
              const form = new FormData();
              form.set("file", file);
              const result = await uploadThumbnail(id, form);
              if ("error" in result) return toast(result.error ?? "Couldn't upload that thumbnail");
              setCustom(`/api/upload/${id}/thumb/custom?t=${file.lastModified}`);
              setDetails((d) => ({ ...d, thumb: "custom" }));
              router.refresh();
            }}
            ab={{
              test: test.now,
              blocked: !canTest,
              onTest: (now, applied) => {
                setTest({ saved, now });
                if (applied && now?.used != null && now.options[now.used].thumb === "custom") setCustom(`/api/upload/${id}/thumb/custom?t=${Date.now()}`);
                router.refresh();
              },
            }}
          />
        </div>
        <aside className="w-full shrink-0 space-y-6 xl:w-[352px]">
          <div className="overflow-hidden rounded-lg bg-chip">
            <PreviewPlayer src={stream} poster={video.thumbnail} duration={video.duration} />
            <div className="space-y-4 px-4 py-4">
              <VideoLink id={id} short={vertical} />
              <div>
                <p className={field}>Filename</p>
                <p className="truncate text-base">{fileName}</p>
              </div>
              <div>
                <p className={field}>Video quality</p>
                <p className="mt-1.5 flex gap-1.5">
                  {["SD", ...(qualities.some((q) => q >= 720) ? ["HD"] : []), ...(qualities.some((q) => q >= 2160) ? ["4K"] : [])].map((q) => (
                    <span key={q} className="rounded-[3px] border-[1.5px] border-text px-0.5 text-[10px] leading-3.5 font-bold">
                      {q}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          </div>
          <div className={boxed}>
            <p className={field}>Notices</p>
            {notices.length ? (
              <ul className="mt-1 space-y-2">
                {notices.map((n) => (
                  <li key={n.label} title={n.impact} className="flex items-center gap-2 text-base">
                    <NoticeIcon tone={n.tone} />
                    {n.href ? (
                      <Link href={n.href} className="hover:underline">
                        {n.label}
                      </Link>
                    ) : (
                      n.label
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-muted">–</p>
            )}
          </div>
          <div>
            <button type="button" popoverTarget="visibility" onClick={() => setDraft(details)} style={{ anchorName: "--visibility" }} className={`${boxed} flex w-full items-center text-left hover:bg-hover`}>
              <span className="min-w-0 flex-1">
                <span className={`block ${field}`}>Visibility</span>
                <span className="mt-0.5 flex items-center gap-2 text-base">
                  <Icon name={icon} />
                  {label}
                </span>
                {details.scheduledAt && <span className="block pl-8 text-xs text-muted">{`${formatDate(details.scheduledAt)}, ${new Date(details.scheduledAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}</span>}
              </span>
              <Icon name="chevronDown" />
            </button>
            <div
              ref={panel}
              id="visibility"
              popover="auto"
              role="dialog"
              aria-label="Visibility"
              style={{ positionAnchor: "--visibility", positionArea: "bottom span-left", positionTryFallbacks: "flip-block" }}
              className="m-0 my-1 max-h-[90vh] w-[min(400px,calc(100vw-32px))] overflow-y-auto rounded-2xl bg-studio-card text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
            >
              <div className="p-4">
                <VisibilityPick videoId={id} value={draft} levels={levels} released={video.publishedAt != null} onChange={setDraft} />
              </div>
              <div className="sticky bottom-0 flex justify-end gap-2 border-t border-studio-border bg-studio-card px-4 py-3">
                <button type="button" onClick={() => panel.current?.hidePopover()} className={secondary}>
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetails({ ...details, visibility: draft.visibility, scheduledAt: draft.scheduledAt, premiere: draft.premiere, memberLevel: draft.memberLevel });
                    panel.current?.hidePopover();
                  }}
                  className={primary}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
          <Link href="/studio/subtitles" aria-label="Edit subtitles" className="flex h-12 items-center gap-3 rounded-lg border border-studio-border px-3 text-base hover:bg-hover">
            <Icon name="subtitles" />
            <span className="flex-1">Subtitles</span>
            <Icon name="edit" />
          </Link>
          {extras}
          {shopping}
        </aside>
      </div>
    </div>
  );
}
