"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import type { AbTest } from "@/lib/abStudio";
import { saveDetails, uploadThumbnail, type Details } from "@/lib/actions/studio";
import DetailsForm, { Box } from "./DetailsForm";

export default function EditVideo({
  id,
  initial,
  thumbnails,
  customThumb,
  vertical,
  fileName,
  qualities,
  preview,
  extras,
  shopping,
  levels = null,
  test: saved,
  canTest,
}: {
  id: string;
  initial: Details;
  thumbnails: { key: string; url: string }[];
  customThumb: string | null;
  vertical: boolean;
  fileName: string;
  qualities: number[];
  preview: string;
  extras?: React.ReactNode;
  shopping?: React.ReactNode;
  levels?: { id: string; name: string }[] | null;
  test: AbTest | null;
  canTest: boolean;
}) {
  const router = useRouter();
  const [details, setDetails] = useState(initial);
  const [custom, setCustom] = useState(customThumb);
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState({ saved, now: saved });
  if (test.saved !== saved) setTest({ saved, now: saved });
  const dirty = JSON.stringify(details) !== JSON.stringify(initial);
  const link = `/watch?v=${id}`;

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[25px] font-medium">Video details</h1>
        <div className="flex gap-2">
          <button disabled={!dirty} onClick={() => setDetails(initial)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
            Undo changes
          </button>
          <button disabled={!dirty || saving} onClick={save} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
            Save
          </button>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-8 xl:flex-row">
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
        <aside className="w-full shrink-0 space-y-4 xl:w-[352px]">
          <div className="overflow-hidden rounded bg-studio-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" className="aspect-video w-full bg-black object-contain" />
            <div className="space-y-3 px-4 py-3">
              <div>
                <p className="text-xs text-muted">Video link</p>
                <a href={link} target="_blank" rel="noreferrer" className="block truncate text-[15px] text-blue">
                  {link}
                </a>
              </div>
              <div>
                <p className="text-xs text-muted">Filename</p>
                <p className="truncate text-[15px]">{fileName}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Video quality</p>
                <div className="mt-1 flex gap-1">
                  {["SD", ...(qualities.some((q) => q >= 720) ? ["HD"] : [])].map((q) => (
                    <span key={q} className="rounded-sm border border-studio-border px-1.5 text-xs font-medium">
                      {q}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <Box label="Visibility">
            <select
              value={details.scheduledAt ? "scheduled" : details.visibility}
              onChange={(e) => setDetails({ ...details, visibility: e.target.value === "scheduled" ? "private" : (e.target.value as Details["visibility"]), scheduledAt: e.target.value === "scheduled" ? details.scheduledAt ?? Date.now() + 86_400_000 : null })}
              className="mt-1 w-full bg-transparent text-[15px] outline-none"
            >
              <option value="private" className="bg-studio-card">Private</option>
              <option value="unlisted" className="bg-studio-card">Unlisted</option>
              {levels && (
                <option value="members" className="bg-studio-card">
                  Members only
                </option>
              )}
              <option value="public" className="bg-studio-card">Public</option>
              <option value="scheduled" className="bg-studio-card">Scheduled</option>
            </select>
          </Box>
          {levels && levels.length > 1 && details.visibility === "members" && (
            <Box label="Available to">
              <select value={details.memberLevel ?? ""} onChange={(e) => setDetails({ ...details, memberLevel: e.target.value || null })} className="mt-1 w-full bg-transparent text-[15px] outline-none">
                <option value="" className="bg-studio-card">
                  All levels
                </option>
                {levels.slice(1).map((l) => (
                  <option key={l.id} value={l.id} className="bg-studio-card">
                    {l.name} and above
                  </option>
                ))}
              </select>
            </Box>
          )}
          {extras}
          {shopping}
          <a href={vertical ? `/shorts/${id}` : link} target="_blank" rel="noreferrer" className="flex h-9 w-fit items-center gap-2 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            <Icon name="playSmall" size={18} />
            View on YouTube
          </a>
        </aside>
      </div>
    </div>
  );
}
