"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { openShareLink, SHARE_TARGETS } from "@/components/watch/shareTargets";
import { loadDraft } from "@/lib/actions/studio";
import { VideoLink } from "./EditVideo";
import type { UploadRequest } from "./events";
import StudioDialog from "./StudioDialog";
import { primary } from "./styles";
import UploadPanel from "./UploadPanel";
import { clearUploads, startUpload } from "./uploads";
import UploadSteps from "./UploadSteps";

const MAX = 15;

type Draft = { id: string; data: NonNullable<Awaited<ReturnType<typeof loadDraft>>> };
type Published = { id: string; title: string; thumbnail: string; short: boolean };

export default function UploadDialog({ levels, partner }: { levels: { id: string; name: string }[] | null; partner: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(params.get("upload") === "1");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [published, setPublished] = useState<Published | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const playlist = useRef<string>(undefined);

  const edit = useCallback(async (id: string) => {
    const data = await loadDraft(id);
    if (!data) return toast("This video isn't available.");
    setDraft({ id, data });
    setOpen(true);
  }, []);

  useEffect(() => {
    const show = (e: Event) => {
      const { detail } = e as CustomEvent<UploadRequest>;
      playlist.current = detail.playlist;
      if (detail.draft) edit(detail.draft);
      else setOpen(true);
    };
    window.addEventListener("studio:upload", show);
    return () => window.removeEventListener("studio:upload", show);
  }, [edit]);

  const close = () => {
    setOpen(false);
    setDraft(null);
    setPublished(null);
    setError(null);
    clearUploads();
    if (params.get("upload")) router.replace("/studio/content");
  };

  const start = async (files: File[]) => {
    if (!files.length) return;
    if (files.length > MAX) return setError(`You can upload up to ${MAX} videos at a time.`);
    setError(null);
    const [first] = await Promise.all(files.map((file) => startUpload(file, playlist.current)));
    if (files.length > 1) {
      setOpen(false);
      router.push("/studio/content");
      router.refresh();
    } else if ("error" in first) {
      setError(first.error);
      clearUploads();
    } else edit(first.id);
  };

  if (!open) return <UploadPanel />;

  if (published) {
    return (
      <StudioDialog
        title="Video published"
        width={600}
        onClose={close}
        actions={
          <button type="button" onClick={close} className={primary}>
            Close
          </button>
        }
      >
        <div className="flex gap-4">
          <span className="aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {published.thumbnail && <img src={published.thumbnail} alt="" className="size-full object-contain" />}
          </span>
          <p className="line-clamp-3 text-base font-medium">{published.title}</p>
        </div>
        <h3 className="mt-6 mb-3 text-base font-medium">Share a link</h3>
        <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
          {SHARE_TARGETS.map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => openShareLink(t.href({ url: `${location.origin}${published.short ? "/shorts/" : "/watch?v="}${published.id}`, title: published.title, description: "", image: location.origin + published.thumbnail }))}
              className="flex w-[70px] shrink-0 flex-col items-center gap-2 py-1 text-xs"
            >
              <span className="size-12 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: t.icon }} />
              {t.name}
            </button>
          ))}
        </div>
        <div className="rounded-lg bg-chip py-1.5 pr-1 pl-4">
          <VideoLink id={published.id} short={published.short} />
        </div>
      </StudioDialog>
    );
  }

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4 sm:p-6">
      {draft ? (
        <UploadSteps key={draft.id} id={draft.id} draft={draft.data} levels={levels} partner={partner} onClose={close} onPublished={setPublished} />
      ) : (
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
            start([...e.dataTransfer.files]);
          }}
          className="flex h-[min(85vh,700px)] w-[960px] max-w-full flex-col rounded-2xl bg-studio-card"
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-studio-border pr-3 pl-6">
            <h2 className="text-xl font-medium">Upload videos</h2>
            <button type="button" aria-label="Close" onClick={close} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" />
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <button type="button" aria-label="Select files" onClick={() => picker.current?.click()} className={`flex size-[136px] items-center justify-center rounded-full ${dragging ? "bg-chip-hover text-text" : "bg-chip text-muted"}`}>
              <Icon name="upload" size={56} />
            </button>
            <p className="mt-6 text-base">Drag and drop video files to upload</p>
            <p className="mt-1 text-sm text-muted">Your videos will be private until you publish them.</p>
            {error && <p className="mt-3 text-sm text-[#ff4e45]">{error}</p>}
            <button type="button" onClick={() => picker.current?.click()} className={`${primary} mt-8`}>
              Select files
            </button>
            <input ref={picker} type="file" accept="video/*" multiple hidden onChange={(e) => start([...(e.target.files ?? [])])} />
          </div>
          <p className="px-6 pb-6 text-center text-xs text-muted">
            By submitting your videos to YouTube, you acknowledge that you agree to YouTube&apos;s Terms of Service and Community Guidelines.
            <br />
            Please make sure that you do not violate others&apos; copyright or privacy rights.
          </p>
        </div>
      )}
    </div>
  );
}
