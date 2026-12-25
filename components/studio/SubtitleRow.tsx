"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { deleteCaptions, uploadCaptions } from "@/lib/actions/studio";
import { formatDuration } from "@/lib/format";
import { LANGUAGES } from "@/lib/languages";
import { useCan } from "./Access";
import SubtitleEditor from "./SubtitleEditor";

type Track = { lang: string; label: string; auto: boolean; modified: string };

export default function SubtitleRow({ video }: { video: { id: string; title: string; thumbnail: string; duration: number; isShort: boolean; tracks: Track[] } }) {
  const router = useRouter();
  const canEdit = useCan("subtitles");
  const [adding, setAdding] = useState(false);
  const [lang, setLang] = useState("en");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    form.set("lang", lang);
    form.set("label", LANGUAGES.find(([code]) => code === lang)?.[1] ?? "English");
    const result = await uploadCaptions(video.id, form);
    setBusy(false);
    if ("error" in result) return toast(result.error ?? "Couldn't add subtitles");
    toast("Subtitles published");
    setAdding(false);
    router.refresh();
  };

  return (
    <tr className="border-b border-studio-border align-top">
      <td className="py-3 pl-4">
        <div className="flex gap-4">
          <div className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={video.thumbnail} alt="" className={`size-full ${video.isShort ? "object-contain" : "object-cover"}`} />
            <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-xs text-white">{formatDuration(video.duration)}</span>
          </div>
          <p className="line-clamp-2 text-[13px]">{video.title}</p>
        </div>
      </td>
      <td className="py-3 text-[13px]">
        {video.tracks.length ? (
          <div className="flex flex-wrap gap-2">
            {video.tracks.map((t) => (
              <span key={t.lang} className={`flex h-7 items-center gap-1 rounded-full bg-chip pl-3 ${canEdit ? "pr-1" : "pr-3"}`}>
                {t.auto ? t.label.replace(" (auto-generated)", "") : t.label}
                {t.auto && <span className="text-muted">(automatic)</span>}
                {canEdit && (
                  <>
                    <button
                      aria-label={`${t.auto ? "Duplicate and edit" : "Edit"} ${t.label} subtitles`}
                      title={t.auto ? "Duplicate and edit" : "Edit"}
                      onClick={() => setEditing(t.lang)}
                      className="flex size-5 items-center justify-center rounded-full hover:bg-chip-hover"
                    >
                      <Icon name="edit" size={14} />
                    </button>
                    <button
                      aria-label={`Delete ${t.label} subtitles`}
                      onClick={async () => {
                        await deleteCaptions(video.id, t.lang);
                        toast("Subtitles deleted");
                        router.refresh();
                      }}
                      className="flex size-5 items-center justify-center rounded-full hover:bg-chip-hover"
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </>
                )}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-muted">–</span>
        )}
      </td>
      <td className="py-3 text-[13px]">{video.tracks[0]?.modified ?? "–"}</td>
      <td className="py-3 pr-4 text-right">
        {!canEdit ? null : adding ? (
          <div className="flex items-center justify-end gap-2">
            <select value={lang} onChange={(e) => setLang(e.target.value)} className="h-9 rounded-sm border border-studio-border bg-studio-card px-2 text-[13px]">
              {LANGUAGES.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
            <label className={`flex h-9 cursor-pointer items-center rounded-sm bg-blue px-3 text-sm font-medium text-white uppercase ${busy ? "opacity-50" : ""}`}>
              Upload file
              <input
                type="file"
                accept=".srt,.vtt"
                hidden
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) upload(file);
                }}
              />
            </label>
            <button onClick={() => setAdding(false)} className="h-9 rounded-sm px-3 text-sm font-medium uppercase hover:bg-hover">
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            Add language
          </button>
        )}
      </td>
    {editing &&
        createPortal(
          <SubtitleEditor
            videoId={video.id}
            lang={editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              router.refresh();
            }}
          />,
          document.body,
        )}
    </tr>
  );
}
